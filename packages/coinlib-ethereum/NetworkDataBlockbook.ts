import { NetworkType, BlockInfo, BigNumber } from "../coinlib-common/index.js";
import { Logger, assertType, DelegateLogger, Numeric } from "../ts-common/index.js";
import { BlockbookEthereum, BlockInfoEthereum, GetAddressDetailsOptions, NormalizedTxEthereum, SpecificTxEthereum } from "../coinlib-client/index.js";
import { EthereumBlockbookConnectedConfig, BlockbookServerAPI, EthereumNetworkDataProvider, EthereumStandardizedERC20Transaction, EthereumStandardizedTransaction, NetworkDataProviders } from "./types.js";
import { resolveServer, retryIfDisconnected, getBlockBookTxFromAndToAddress } from "./utils.js";

export class NetworkDataBlockbook implements EthereumNetworkDataProvider {
	networkType: NetworkType;
	logger: Logger;
	api: BlockbookServerAPI | null;
	server: string[] | null;

	constructor(config: EthereumBlockbookConnectedConfig) {
		assertType(EthereumBlockbookConnectedConfig, config);
		this.networkType = config.network;
		this.logger = new DelegateLogger(config.logger, config.packageName);
		const { api, server } = resolveServer(config, this.logger);
		this.api = api;
		this.server = server;
	}

	getApi(): BlockbookEthereum {
		if (this.server === null) {
			throw new Error("Cannot access blockbook network when configured with null server");
		}
		return this.api as BlockbookEthereum;
	}

	async init(): Promise<void> {
		await this.getApi().connect();
	}

	async destroy(): Promise<void> {
		await this.getApi().disconnect();
	}

	/**
	 * Checks if the WebSocket connection is currently active and healthy
	 */
	isConnected(): boolean {
		try {
			const api = this.getApi();
			// Check if API has an isConnected method (some implementations do)
			if (typeof (api as any).isConnected === "function") {
				return (api as any).isConnected();
			}
			// Fallback: assume connected if API exists and server is configured
			return this.server !== null;
		} catch {
			return false;
		}
	}

	async _retryDced<T>(fn: () => Promise<T>, additionalRetryableErrors?: string[]): Promise<T> {
		await this._ensureConnection();
		return retryIfDisconnected(fn, this.getApi(), this.logger, additionalRetryableErrors);
	}

	/**
	 * Ensures WebSocket connection is properly established and ready for use.
	 * Implements progressive retry logic with connection health checks.
	 */
	private async _ensureConnection(maxAttempts: number = 3): Promise<void> {
		const api = this.getApi();

		// First, check if already connected and healthy
		if (typeof (api as any).isConnected === "function" && (api as any).isConnected()) {
			try {
				await this._verifyConnectionHealth(api);
				this.logger.debug("WebSocket connection already established and healthy");
				return;
			} catch (healthCheckError) {
				this.logger.debug("Existing connection failed health check, will reconnect");
				// Continue with reconnection attempts below
			}
		}

		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			try {
				this.logger.debug(`Establishing WebSocket connection (attempt ${attempt}/${maxAttempts})...`);

				// Attempt to connect
				await api.connect();

				// Progressive delay to allow WebSocket to stabilize
				const stabilizationDelay = Math.min(1000 * attempt, 5000); // 1s, 2s, 3s+ (max 5s)
				await new Promise((resolve) => setTimeout(resolve, stabilizationDelay));

				// Verify connection health with a lightweight API call
				try {
					await this._verifyConnectionHealth(api);
					this.logger.debug(`WebSocket connection established successfully (attempt ${attempt})`);
					return; // Success - exit immediately
				} catch (healthCheckError) {
					const errorMsg = healthCheckError instanceof Error ? healthCheckError.message : String(healthCheckError);
					this.logger.warn(`Connection health check failed on attempt ${attempt}: ${errorMsg}`);

					// Cleanup failed connection before retry
					try {
						await api.disconnect();
					} catch (disconnectError) {
						// Ignore disconnect errors during cleanup
					}

					if (attempt === maxAttempts) {
						throw healthCheckError;
					}
					// Continue to retry
				}
			} catch (connectionError) {
				const errorMsg = connectionError instanceof Error ? connectionError.message : String(connectionError);
				this.logger.warn(`Connection attempt ${attempt} failed: ${errorMsg}`);

				// Cleanup failed connection before retry
				try {
					await api.disconnect();
				} catch (disconnectError) {
					// Ignore disconnect errors during cleanup
				}

				if (attempt === maxAttempts) {
					throw new Error(`Failed to establish WebSocket connection after ${maxAttempts} attempts: ${errorMsg}`);
				}

				// Progressive backoff before retry
				const backoffDelay = Math.min(2000 * attempt, 10000); // 2s, 4s, 6s+ (max 10s)
				this.logger.debug(`Waiting ${backoffDelay}ms before retry...`);
				await new Promise((resolve) => setTimeout(resolve, backoffDelay));
			}
		}
	}

	/**
	 * Verifies WebSocket connection health by attempting a lightweight API call.
	 * This helps ensure the connection is not just established but actually functional.
	 */
	private async _verifyConnectionHealth(api: BlockbookEthereum): Promise<void> {
		try {
			// Try getInfo as it's a lightweight operation that verifies the WebSocket is working
			await Promise.race([api.getInfo(), new Promise((_, reject) => setTimeout(() => reject(new Error("Connection health check timeout")), 10000))]);
		} catch (error) {
			// If health check fails, the connection might not be properly established
			const errorMsg = error instanceof Error ? error.message : String(error);
			throw new Error(`WebSocket connection health check failed: ${errorMsg}`);
		}
	}

	// Implementation of EthereumNetworkDataProvider interface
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

	async getCurrentBlockNumber(): Promise<number> {
		const info = await this._retryDced(() => this.getApi().getInfo());
		return info.bestHeight;
	}

	async getTransaction(txId: string): Promise<EthereumStandardizedTransaction> {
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

	async getERC20Transaction(txId: string, tokenAddress: string): Promise<EthereumStandardizedERC20Transaction> {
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

	async getAddressBalance(address: string): Promise<string> {
		const { balance } = await this.getAddressDetails(address);
		return balance;
	}

	async getAddressBalanceERC20(address: string, tokenAddress: string): Promise<string> {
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
			dataProvider: NetworkDataProviders.Blockbook,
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
}
