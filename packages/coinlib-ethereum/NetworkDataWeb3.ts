import { BlockInfo, BigNumber } from "../coinlib-common/index.js";
import { Logger, DelegateLogger, isNull, isNumber } from "../ts-common/index.js";
import { GetAddressDetailsOptions } from "../coinlib-client/index.js";
import Web3 from "web3";
// TransactionConfig moved in web3 v4, use local interface
interface TransactionConfig {
	from?: string;
	to?: string;
	value?: string | number;
	gas?: string | number;
	gasPrice?: string | number;
	data?: string;
	nonce?: number;
}
import Contract from "web3-eth-contract";
// Use any for web3-eth types that have changed
type Block = any;
type Transaction = any;
type TransactionReceipt = any;
import * as t from "io-ts";

import { TOKEN_METHODS_ABI, FULL_ERC20_TOKEN_METHODS_ABI, MAXIMUM_GAS, GAS_ESTIMATE_MULTIPLIER, PACKAGE_NAME } from "./constants.js";
import { EthereumWeb3Config, EthTxType, EthereumNetworkDataProvider, EthereumStandardizedTransaction, EthereumStandardizedERC20Transaction, NetworkDataProviders, ERC20TokenTransfer } from "./types.js";
import { deriveCreate1Address, retryIfDisconnected } from "./utils.js";
import { LOG_TOPIC_ERC20_TRANSFER } from "./erc20/constants.js";

export class NetworkDataWeb3 implements EthereumNetworkDataProvider {
	web3: Web3;
	eth: Web3["eth"];
	logger: Logger;
	server: string | null;

	constructor(config: EthereumWeb3Config) {
		this.logger = new DelegateLogger(config.logger, this.constructor.name);
		this.server = config.fullNode || null;

		let provider: any;
		if (config.web3) {
			this.web3 = config.web3;
		} else if (isNull(this.server)) {
			this.web3 = new Web3();
		} else if (this.server.startsWith("http")) {
			provider = new Web3.providers.HttpProvider(this.server, config.providerOptions);
			this.web3 = new Web3(provider);
		} else if (this.server.startsWith("ws")) {
			provider = new Web3.providers.WebsocketProvider(this.server, config.providerOptions);
			this.web3 = new Web3(provider);
		} else {
			throw new Error(`Invalid ethereum payments fullNode, must start with http or ws: ${this.server}`);
		}

		// Debug mode to print out all outgoing req/res
		if (provider && process.env.NODE_DEBUG && process.env.NODE_DEBUG.includes(PACKAGE_NAME)) {
			const send = provider.send;
			provider.send = (payload: any, cb: Function) => {
				// this.logger.debug(`web3 provider request ${this.server}`, payload)
				send.call(provider, payload, (error: Error, result: any) => {
					if (error) {
						// this.logger.debug(`web3 provider response error ${this.server}`, error)
					} else {
						// this.logger.debug(`web3 provider response result ${this.server}`, result)
					}
					cb(error, result);
				});
			};
		}

		this.eth = this.web3.eth;

		// Configure transaction timeouts for Web3.js v4
		// Use reasonable timeout values instead of -1 which causes issues
		this.eth.transactionPollingTimeout = 10000; // 10 seconds
		this.eth.transactionBlockTimeout = 120; // 120 blocks
		this.eth.transactionConfirmationBlocks = 1; // Require 1 confirmation
	}

	protected newContract(...args: ConstructorParameters<typeof Contract>) {
		const contract = new Contract(...args);
		contract.setProvider(this.eth.currentProvider);
		// Use reasonable timeout values for contracts
		contract.transactionPollingTimeout = 10000; // 10 seconds
		contract.transactionBlockTimeout = 120; // 120 blocks
		contract.transactionConfirmationBlocks = 1; // Require 1 confirmation
		return contract;
	}

	/**
	 * Recursively converts BigInt values to strings to avoid JSON serialization issues
	 */
	private serializeBigIntValues(obj: any): any {
		if (obj === null || obj === undefined) {
			return obj;
		}

		if (typeof obj === "bigint") {
			return obj.toString();
		}

		if (Array.isArray(obj)) {
			return obj.map((item) => this.serializeBigIntValues(item));
		}

		if (typeof obj === "object") {
			const result: any = {};
			for (const [key, value] of Object.entries(obj)) {
				result[key] = this.serializeBigIntValues(value);
			}
			return result;
		}

		return obj;
	}

	async getCurrentBlockNumber(): Promise<number> {
		const blockNumber = await this._retryDced(() => this.eth.getBlockNumber());
		return Number(blockNumber); // Convert bigint to number for compatibility
	}

	async getTransactionReceipt(txId: string): Promise<TransactionReceipt | null> {
		return this._retryDced(() => this.eth.getTransactionReceipt(txId));
	}

	/**
	 * Efficiently fetch multiple transaction receipts in batches
	 * This reduces the number of concurrent RPC calls and improves performance
	 *
	 * Performance optimizations:
	 * - Small batches (≤5 tx): Use Promise.all for speed
	 * - Large batches: Chunk into groups of 10 to avoid overwhelming RPC endpoints
	 * - Graceful fallback to sequential processing if parallel processing fails
	 * - Detailed logging for monitoring and debugging
	 */
	async batchGetTransactionReceipts(txHashes: string[]): Promise<(TransactionReceipt | null)[]> {
		if (txHashes.length === 0) {
			return [];
		}

		const startTime = Date.now();
		this.logger.debug(`Starting batch fetch for ${txHashes.length} transaction receipts`);

		// For small numbers of transactions, use Promise.all directly
		if (txHashes.length <= 5) {
			const results = await Promise.all(txHashes.map((hash) => this.getTransactionReceipt(hash)));
			this.logger.debug(`Completed small batch in ${Date.now() - startTime}ms`);
			return results;
		}

		// For larger batches, chunk the requests to avoid overwhelming the RPC endpoint
		const BATCH_SIZE = 10;
		const results: (TransactionReceipt | null)[] = [];

		try {
			// Process transactions in chunks
			for (let i = 0; i < txHashes.length; i += BATCH_SIZE) {
				const chunk = txHashes.slice(i, i + BATCH_SIZE);
				const batchNum = Math.floor(i / BATCH_SIZE) + 1;
				const totalBatches = Math.ceil(txHashes.length / BATCH_SIZE);

				this.logger.debug(`Fetching transaction receipts batch ${batchNum}/${totalBatches} (${chunk.length} transactions)`);

				const chunkResults = await Promise.all(chunk.map((hash) => this.getTransactionReceipt(hash)));
				results.push(...chunkResults);
			}

			this.logger.debug(`Completed chunked batch processing in ${Date.now() - startTime}ms`);
			return results;
		} catch (error) {
			this.logger.warn("Batch transaction receipt fetching failed, falling back to sequential processing:", error);

			// Fallback: process sequentially to avoid overwhelming the endpoint
			const results: (TransactionReceipt | null)[] = [];
			for (const hash of txHashes) {
				try {
					const receipt = await this.getTransactionReceipt(hash);
					results.push(receipt);
				} catch (err) {
					this.logger.warn(`Failed to get receipt for transaction ${hash}:`, err);
					results.push(null);
				}
			}

			this.logger.debug(`Completed sequential fallback processing in ${Date.now() - startTime}ms`);
			return results;
		}
	}

	async getTokenInfo(tokenAddress: string): Promise<{ tokenSymbol: string; tokenDecimals: string; tokenName: string }> {
		const tokenContract = this.newContract(FULL_ERC20_TOKEN_METHODS_ABI, tokenAddress);

		const [tokenSymbol, tokenDecimals, tokenName] = await Promise.all([tokenContract.methods.symbol().call(), tokenContract.methods.decimals().call(), tokenContract.methods.name().call()]);

		return { tokenSymbol, tokenDecimals, tokenName };
	}

	async getBlock(id?: string | number, includeTransactionObjects: boolean = false): Promise<BlockInfo> {
		const idParam = id ?? "latest";
		let block: Block;
		if (includeTransactionObjects) {
			block = await this._retryDced(() => this.eth.getBlock(idParam, true));
		} else {
			block = await this._retryDced(() => this.eth.getBlock(idParam, false));
		}

		return this.standardizeBlock(block);
	}

	async getERC20Transaction(txId: string, tokenAddress: string) {
		const tx = await this._retryDced(() => this.eth.getTransaction(txId));

		const txReceipt = await this.getTransactionReceipt(txId);

		const block = await this.getBlock(tx.blockHash!);
		const currentBlockNumber = await this.getCurrentBlockNumber();
		const tokenDetails = await this.getTokenInfo(tokenAddress);

		return this.standardizeERC20Transaction(
			{ tx, txReceipt },
			{
				blockTime: block.time,
				currentBlockNumber,
				...tokenDetails,
			}
		);
	}

	async getAddressBalance(address: string): Promise<string> {
		const balance = await this._retryDced(() => this.eth.getBalance(address));
		return balance.toString(); // Convert bigint to string for compatibility
	}

	async getAddressDetails(address: string, options?: GetAddressDetailsOptions) {
		try {
			// Get basic address information
			const balance = await this.getAddressBalance(address);
			const nonce = await this.getNextNonce(address);

			// For basic details, return minimal information
			if (options?.details === "basic") {
				return {
					address,
					balance,
					nonce: nonce.toString(),
					txs: 0, // Transaction count not available via basic Web3
					unconfirmedTxs: 0,
				};
			}

			// For detailed information, we can't provide transaction history via Web3
			// This would require additional indexing services
			return {
				address,
				balance,
				nonce: nonce.toString(),
				txs: 0,
				unconfirmedTxs: 0,
				transactions: [], // Empty array as Web3 doesn't provide transaction history
				page: options?.page || 1,
				totalPages: 1,
				itemsOnPage: 0,
			};
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error);
			throw new Error(`Failed to get address details for ${address}: ${errorMessage}`);
		}
	}

	async getAddressBalanceERC20(address: string, tokenAddress: string) {
		try {
			const contract = this.newContract(FULL_ERC20_TOKEN_METHODS_ABI, tokenAddress);
			const balance: string = await contract.methods.balanceOf(address).call({});

			// Get token decimals to convert to main denomination
			const decimals: string = await contract.methods.decimals().call({});
			const balanceBigNumber = new BigNumber(balance);
			const decimalsBigNumber = new BigNumber(10).pow(decimals);

			// Convert from base units to main denomination
			const mainDenominationBalance = balanceBigNumber.div(decimalsBigNumber);

			return mainDenominationBalance.toString();
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error);

			// Check for common errors and provide helpful messages
			if (errorMessage.includes("Parameter decoding error") || errorMessage.includes("Returned values aren't valid")) {
				throw new Error(`ERC20 contract not found or invalid at address ${tokenAddress}. Please verify the token contract address is correct for the current network. If using testnet, ensure you're using testnet token addresses, not mainnet addresses.`);
			}

			if (errorMessage.includes("Out of Gas")) {
				throw new Error(`Gas limit exceeded when calling balanceOf for token ${tokenAddress}. The contract may be invalid or not properly implemented.`);
			}

			if (errorMessage.includes("node which is not fully synced")) {
				throw new Error(`Ethereum node is not fully synced. Please try again later or use a different RPC endpoint.`);
			}

			// Re-throw with enhanced context
			throw new Error(`Failed to get ERC20 balance for token ${tokenAddress}: ${errorMessage}`);
		}
	}
	async estimateGas(txObject: TransactionConfig, txType: EthTxType): Promise<number> {
		try {
			// estimateGas mutates txObject so must pass in a clone
			let gas = await this._retryDced(() => this.eth.estimateGas({ ...txObject }));
			if (!isNumber(gas) && typeof gas !== "bigint") {
				// this.logger.warn(`Received invalid non-numeric gas estimate from web3: ${gas}`)
				return MAXIMUM_GAS[txType];
			}

			// Convert bigint to number for calculations
			let gasNumber = typeof gas === "bigint" ? Number(gas) : gas;

			if (gasNumber > 21000) {
				// No need for multiplier for regular ethereum transfers
				gasNumber = gasNumber * GAS_ESTIMATE_MULTIPLIER;
			}

			const maxGas = MAXIMUM_GAS[txType];
			if (gasNumber > maxGas) {
				gasNumber = maxGas;
			}

			const result = Math.ceil(gasNumber);
			// this.logger.debug(`Estimated gas limit of ${result} for ${txType}`)
			return result;
		} catch (e) {
			// this.logger.warn(`Failed to estimate gas for ${txType} -- ${e}`)
			return MAXIMUM_GAS[txType];
		}
	}

	async getNextNonce(address: string): Promise<number> {
		const nonce = await this._retryDced(() => this.eth.getTransactionCount(address, "pending"));
		return Number(nonce); // Convert bigint to number for compatibility
	}

	/**
	 * Force refresh the nonce from the blockchain, bypassing any potential caching.
	 * Useful when dealing with "nonce too low" errors to get the most up-to-date nonce.
	 */
	async getNextNonceFresh(address: string): Promise<number> {
		// Use "latest" instead of "pending" to get the definitive blockchain state
		// then add 1 for the next available nonce
		const latestNonce = await this._retryDced(() => this.eth.getTransactionCount(address, "latest"));
		const pendingNonce = await this._retryDced(() => this.eth.getTransactionCount(address, "pending"));

		// Return the higher of the two to handle both confirmed and pending transactions
		const highestNonce = Number(latestNonce) > Number(pendingNonce) ? Number(latestNonce) : Number(pendingNonce);
		return highestNonce;
	}

	async getGasPrice(): Promise<string> {
		try {
			const gasPrice = await this._retryDced(() => this.eth.getGasPrice());
			// Convert BigInt to string before passing to BigNumber
			const gasPriceStr = typeof gasPrice === "bigint" ? gasPrice.toString() : gasPrice;
			const wei = new BigNumber(gasPriceStr);
			if (wei.isNaN()) {
				// this.logger.warn('Retrieved invalid NaN gas price from web3')
				return "";
			}
			// this.logger.log(`Retrieved gas price of ${wei.div(1e9)} Gwei from web3`)
			return wei.dp(0, BigNumber.ROUND_DOWN).toFixed();
		} catch (e) {
			// this.logger.warn('Failed to retrieve gas price from web3 - ', e.toString())
			return "";
		}
	}

	async getTransaction(txId: string) {
		const tx = await this._retryDced(() => this.eth.getTransaction(txId));

		const txReceipt = await this.getTransactionReceipt(txId);
		const currentBlockNumber = await this.getCurrentBlockNumber();
		const block = await this.getBlock(tx.blockHash!);

		return this.standardizeTransaction(tx, txReceipt, {
			blockTime: block.time,
			currentBlockNumber,
		});
	}

	async standardizeBlock(block: Block) {
		const blockTime = block.timestamp ? new Date(isNumber(block.timestamp) ? block.timestamp * 1000 : typeof block.timestamp === "bigint" ? Number(block.timestamp) * 1000 : block.timestamp) : null;

		let transactionHashes: string[] = [];
		let standardizedTransactions: EthereumStandardizedTransaction[] = [];
		if (t.array(t.string).is(block.transactions)) {
			transactionHashes = block.transactions;
		} else {
			const currentBlockNumber = await this.getCurrentBlockNumber();

			// Extract transaction hashes first
			block.transactions.forEach((tx: any) => {
				transactionHashes.push(tx.hash);
			});

			// Use batch request to fetch all transaction receipts efficiently
			const txReceipts = await this.batchGetTransactionReceipts(transactionHashes);

			// Process transactions with their corresponding receipts
			const standardizedTransactionsPromise = block.transactions.map((tx: any, index: number) => {
				const txReceipt = txReceipts[index];
				return this.standardizeTransaction(tx, txReceipt, {
					blockTime,
					currentBlockNumber,
				});
			});

			standardizedTransactions = await Promise.all(standardizedTransactionsPromise);
		}

		const blockInfo: BlockInfo = {
			id: block.hash,
			height: typeof block.number === "bigint" ? Number(block.number) : block.number,
			previousId: block.parentHash,
			time: blockTime!,
			raw: {
				...this.serializeBigIntValues(block),
				transactions: standardizedTransactions,
				transactionHashes,
				dataProvider: NetworkDataProviders.Web3,
			},
		};

		return blockInfo;
	}

	async getTokenTransfers(txReceipt: TransactionReceipt | null): Promise<ERC20TokenTransfer[]> {
		if (!txReceipt || txReceipt.logs.length < 1) {
			return [];
		}

		const erc20TokenTransfers = txReceipt.logs.filter((log: any) => log.topics[0] === LOG_TOPIC_ERC20_TRANSFER);
		const result: ERC20TokenTransfer[] = [];

		for (const tokenTransfer of erc20TokenTransfers) {
			const tokenInfo = await this.getTokenInfo(tokenTransfer.address);

			const [, from, to] = tokenTransfer.topics;

			const fromAddress = this.web3.eth.abi.decodeParameter("address", from) as unknown;
			const toAddress = this.web3.eth.abi.decodeParameter("address", to) as unknown;

			result.push({
				decimals: new BigNumber(tokenInfo.tokenDecimals).toNumber(),
				symbol: tokenInfo.tokenSymbol,
				name: tokenInfo.tokenName,
				token: tokenTransfer.address,
				type: "ERC20",
				value: new BigNumber(String(tokenTransfer.data)).toString(),
				from: fromAddress as string,
				to: toAddress as string,
			});
		}

		return result;
	}

	async standardizeTransaction(
		tx: Transaction,
		txReceipt: TransactionReceipt | null,
		{
			blockTime,
			currentBlockNumber,
		}: {
			blockTime: Date | null;
			currentBlockNumber: number;
		}
	): Promise<EthereumStandardizedTransaction> {
		const gasUsed = txReceipt?.gasUsed ? (typeof txReceipt.gasUsed === "bigint" ? Number(txReceipt.gasUsed) : txReceipt.gasUsed) : 0;
		const status = txReceipt?.status ?? false;
		let contractAddress = txReceipt?.contractAddress ?? undefined;

		if (!tx.from) {
			// this.logger.warn(`Missing tx.from in tx ${tx.hash}`, tx, txReceipt)
			throw new Error(`Missing tx.from in tx ${tx.hash}`);
		}

		let to = tx.to ?? contractAddress;
		if (!to) {
			to = deriveCreate1Address(tx.from, tx.nonce);
			contractAddress = to;
		}
		const standardizedTransaction: EthereumStandardizedTransaction = {
			from: tx.from,
			to,
			blockHash: tx.blockHash!,
			blockHeight: typeof tx.blockNumber === "bigint" ? Number(tx.blockNumber) : tx.blockNumber!,
			blockTime,
			nonce: typeof tx.nonce === "bigint" ? Number(tx.nonce) : tx.nonce,
			txHash: tx.hash,
			value: typeof tx.value === "bigint" ? tx.value.toString() : tx.value,
			gasUsed,
			gasPrice: typeof tx.gasPrice === "bigint" ? tx.gasPrice.toString() : tx.gasPrice,
			confirmations: tx.blockNumber ? Math.max(currentBlockNumber - Number(tx.blockNumber) + 1, 0) : 0,
			contractAddress,
			status,
			currentBlockNumber,
			dataProvider: NetworkDataProviders.Web3,
			receipt: {
				...this.serializeBigIntValues(txReceipt ?? {}),
				gasUsed: String(gasUsed),
				status,
				logs: txReceipt?.logs ?? [],
			},
			raw: this.serializeBigIntValues(tx),
			tokenTransfers: await this.getTokenTransfers(txReceipt),
		};

		return standardizedTransaction;
	}

	async standardizeERC20Transaction(
		{
			tx,
			txReceipt,
		}: {
			tx: Transaction;
			txReceipt: TransactionReceipt | null;
		},
		{ blockTime, currentBlockNumber, tokenDecimals, tokenName, tokenSymbol }: { blockTime: Date; currentBlockNumber: number; tokenDecimals: string; tokenName: string; tokenSymbol: string }
	): Promise<EthereumStandardizedERC20Transaction> {
		const standardizedTx = await this.standardizeTransaction(tx, txReceipt, {
			currentBlockNumber,
			blockTime,
		});

		const result: EthereumStandardizedERC20Transaction = {
			...standardizedTx,
			txInput: tx.input,
			tokenSymbol,
			tokenDecimals,
			tokenName,
			receipt: standardizedTx.receipt!,
		};

		return result;
	}

	async _retryDced<T>(fn: () => Promise<T>): Promise<T> {
		return retryIfDisconnected(fn, this.logger);
	}
}
