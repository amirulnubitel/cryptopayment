import { BlockInfo, BigNumber } from "../coinlib-common/index.js";
import { Logger } from "../ts-common/index.js";
import { BlockbookEthereum, BlockInfoEthereum, GetAddressDetailsOptions, NormalizedTxEthereum, SpecificTxEthereum } from "../coinlib-client/index.js";

import { EthereumBlockbookConnectedConfig, EthereumNetworkDataProvider, EthereumStandardizedERC20Transaction, EthereumStandardizedTransaction, NetworkDataProviders } from "./types.js";
import { retryIfDisconnected, resolveServer, getBlockBookTxFromAndToAddress, deriveCreate1Address } from "./utils.js";

export class NetworkDataBlockbook implements EthereumNetworkDataProvider {
	private logger: Logger;
	api: BlockbookEthereum | null;
	server: string[] | null;

	constructor(config: EthereumBlockbookConnectedConfig) {
		this.logger = config.logger;
		const { api, server } = resolveServer(config, this.logger);
		this.api = api;
		this.server = server;
	}

	async init(): Promise<void> {
		await this.getApi().connect();
	}

	async destroy(): Promise<void> {
		await this.getApi().disconnect();
	}

	getApi() {
		if (!this.api) {
			throw new Error("Blockbook api is not initialized");
		}

		return this.api;
	}

	async getBlock(id?: string | number, includeTransactionObjects: boolean = false): Promise<BlockInfo> {
		const currentBlockNumber = await this.getCurrentBlockNumber();
		const blockId = id ?? currentBlockNumber;

		const block = await this._retryDced(() => this.getApi().getBlock(blockId));

		return this.standardizeBlock(block, includeTransactionObjects, currentBlockNumber);
	}

	standardizeBlock(block: BlockInfoEthereum, includeTransactionObjects: boolean, currentBlockNumber: number): BlockInfo {
		const blockInfoTime = new Date(Number(block.time) * 1000);

		const transactionHashes: string[] = [];
		const standardizedTransactions: EthereumStandardizedTransaction[] = [];
		for (const tx of block.txs ?? []) {
			transactionHashes.push(tx.txid);

			if (includeTransactionObjects) {
				standardizedTransactions.push(
					this.standardizeTransaction(tx, {
						blockInfoTime,
						currentBlockNumber,
					})
				);
			}
		}

		const blockInfo: BlockInfo = {
			height: block.height,
			id: block.hash,
			previousId: block.previousBlockHash,
			time: blockInfoTime,
			raw: {
				...block,
				transactions: standardizedTransactions,
				transactionHashes,
				dataProvider: NetworkDataProviders.Blockbook,
			},
		};

		return blockInfo;
	}

	async getCurrentBlockNumber() {
		const info = await this._retryDced(() => this.getApi().getInfo());
		return info.bestHeight;
	}

	async getTransaction(txId: string) {
		const tx = await this._retryDced(() => this.getApi().getTx(txId));
		const txSpecific = await this._retryDced(() => this.getApi().getTxSpecific(txId));
		const currentBlockNumber = await this.getCurrentBlockNumber();
		return this.standardizeTransaction(tx, { txSpecific, currentBlockNumber });
	}

	async getAddressDetails(address: string, options?: GetAddressDetailsOptions) {
		return this._retryDced(() => this.getApi().getAddressDetails(address, options));
	}

	async getNextNonce(address: string): Promise<string> {
		const addressDetails = await this.getAddressDetails(address, { details: "basic" });
		return addressDetails.nonce;
	}

	async getERC20Transaction(txId: string, tokenAddress: string) {
		const tx = await this._retryDced(() => this.getApi().getTx(txId));
		const txSpecific = await this._retryDced(() => this.getApi().getTxSpecific(txId));

		const tokenTransfers: NormalizedTxEthereum["tokenTransfers"] = tx.tokenTransfers ?? [];

		if (tokenTransfers.length < 1) {
			throw new Error(`txId=${tx.txid} has no tokenTransfers`);
		}

		const transferredToken = tokenTransfers.find((transfer) => transfer.token.toLowerCase() === tokenAddress.toLowerCase());

		if (!transferredToken) {
			throw new Error(`tx tokenTransfer does not contain token=${tokenAddress}`);
		}

		const currentBlockNumber = await this.getCurrentBlockNumber();

		return this.standardizeERC20Transaction({
			tx,
			txSpecific,
			tokenSymbol: transferredToken.symbol,
			tokenDecimals: transferredToken.decimals.toString(),
			tokenName: transferredToken.name,
			currentBlockNumber,
		});
	}

	async getAddressBalance(address: string) {
		const { balance } = await this.getAddressDetails(address);

		return balance;
	}

	async getAddressBalanceERC20(address: string, tokenAddress: string) {
		try {
			const addressDetails = await this.getAddressDetails(address, { details: "tokenBalances" });

			const tokens = (addressDetails.tokens as unknown as any[]) ?? [];
			const token = tokens.find((token: any) => token.contract.toLowerCase() === tokenAddress.toLowerCase());

			if (!token) {
				return "0";
			}

			// Convert from base units to main denomination using token decimals
			const balance = token.balance!;
			const decimals = token.decimals || 18; // Default to 18 if not specified
			const balanceBigNumber = new BigNumber(balance);
			const decimalsBigNumber = new BigNumber(10).pow(decimals);

			// Convert to main denomination
			const mainDenominationBalance = balanceBigNumber.div(decimalsBigNumber);

			return mainDenominationBalance.toString();
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error);

			// Provide helpful error messages for common issues
			if (errorMessage.includes("not found") || errorMessage.includes("does not exist")) {
				throw new Error(`Token contract ${tokenAddress} not found. Please verify the token contract address is correct for the current network. If using testnet, ensure you're using testnet token addresses, not mainnet addresses.`);
			}

			// Re-throw with enhanced context
			throw new Error(`Failed to get ERC20 balance from Blockbook for token ${tokenAddress}: ${errorMessage}`);
		}
	}
	standardizeTransaction(
		tx: NormalizedTxEthereum,
		{
			currentBlockNumber,
			blockInfoTime,
			txSpecific,
		}: {
			currentBlockNumber: number;
			txSpecific?: SpecificTxEthereum;
			blockInfoTime?: Date;
		}
	): EthereumStandardizedTransaction {
		const { fromAddress, toAddress, contractAddress } = getBlockBookTxFromAndToAddress(tx);

		const blockTime = blockInfoTime ? new Date(blockInfoTime) : new Date(tx.blockTime * 1000);

		const standardizedTransaction: EthereumStandardizedTransaction = {
			blockHash: tx.blockHash!,
			blockHeight: tx.blockHeight,
			blockTime,
			from: fromAddress,
			nonce: tx.ethereumSpecific.nonce,
			to: toAddress,
			txHash: tx.txid,
			value: tx.value,
			confirmations: tx.confirmations,
			gasUsed: tx.ethereumSpecific.gasUsed,
			gasPrice: tx.ethereumSpecific.gasPrice,
			status: Boolean(tx.ethereumSpecific.status),
			contractAddress,
			currentBlockNumber,
			dataProvider: NetworkDataProviders.Web3,
			receipt: txSpecific?.receipt,
			raw: {
				...tx,
				...txSpecific?.tx,
			},
			tokenTransfers: tx.tokenTransfers ?? [],
		};

		return standardizedTransaction;
	}

	standardizeERC20Transaction({
		tx,
		txSpecific,
		tokenSymbol,
		tokenDecimals,
		tokenName,
		currentBlockNumber,
	}: {
		tx: NormalizedTxEthereum;
		txSpecific: SpecificTxEthereum;
		tokenSymbol: string;
		tokenDecimals: string;
		tokenName: string;
		currentBlockNumber: number;
	}): EthereumStandardizedERC20Transaction {
		const standardizedTx = this.standardizeTransaction(tx, { txSpecific, currentBlockNumber });

		const result: EthereumStandardizedERC20Transaction = {
			...standardizedTx,
			txInput: txSpecific.tx.input,
			tokenSymbol,
			tokenDecimals,
			tokenName,
			receipt: txSpecific.receipt,
		};

		return result;
	}

	async _retryDced<T>(fn: () => Promise<T>, additionalRetryableErrors?: string[]): Promise<T> {
		return retryIfDisconnected(fn, this.logger, additionalRetryableErrors);
	}
}
