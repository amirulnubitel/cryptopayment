import { PaymentsUtils, NetworkType, Payport, AutoFeeLevels, FeeRate, FeeRateType, BalanceResult, TransactionStatus, BlockInfo, GetTransactionHistoryOptions, TransactionHistoryResult, TransactionHistoryItem, BigNumber } from "../coinlib-common/index.js";
import { Logger, DelegateLogger, isNil, assertType, Numeric, isUndefined } from "../ts-common/index.js";
import { TronWeb, Transaction as TronTransaction } from "tronweb";

import {
	toMainDenominationString,
	toBaseDenominationString,
	isValidXprv,
	isValidXpub,
	isValidAddress,
	isValidExtraId,
	isValidPrivateKey,
	privateKeyToAddress,
	toMainDenominationBigNumber,
	isSupportedAddressType,
	getSupportedAddressTypes,
	determinePathForIndex,
	deriveUniPubKeyForPath,
} from "./helpers.js";
import { COIN_NAME, COIN_SYMBOL, DECIMAL_PLACES, NETWORK_ENDPOINTS, MIN_BALANCE_SUN, MIN_BALANCE_TRX, PACKAGE_NAME } from "./constants.js";
import { BaseTronPaymentsConfig, TronTransactionInfo } from "./types.js";
import { retryIfDisconnected, toError } from "./utils.js";
import _ from "lodash";

export class TronPaymentsUtils implements PaymentsUtils {
	readonly coinSymbol = COIN_SYMBOL;
	readonly coinName = COIN_NAME;
	readonly coinDecimals = DECIMAL_PLACES;
	readonly networkType: NetworkType;
	logger: Logger;

	fullNode: string;
	solidityNode: string;
	eventServer: string;
	tronweb: TronWeb;

	constructor(config: BaseTronPaymentsConfig = {}) {
		assertType(BaseTronPaymentsConfig, config);
		this.networkType = config.network || NetworkType.Mainnet;
		this.logger = new DelegateLogger(config.logger, PACKAGE_NAME);
		this.fullNode = config.fullNode || NETWORK_ENDPOINTS[this.networkType].fullNode;
		this.solidityNode = config.solidityNode || NETWORK_ENDPOINTS[this.networkType].solidityNode;
		this.eventServer = config.eventServer || NETWORK_ENDPOINTS[this.networkType].eventServer;
		this.tronweb = new TronWeb(this.fullNode, this.solidityNode, this.eventServer);
	}

	async init() {}
	async destroy() {}

	isValidExtraId(extraId: string): boolean {
		return isValidExtraId(extraId);
	}

	isValidAddress(address: string): boolean {
		return isValidAddress(address);
	}

	standardizeAddress(address: string): string | null {
		if (!isValidAddress(address)) {
			return null;
		}
		return address;
	}

	private _getPayportValidationMessage(payport: Payport): string | undefined {
		const { address, extraId } = payport;
		if (!isValidAddress(address)) {
			return "Invalid payport address";
		}
		if (!isNil(extraId) && !isValidExtraId(extraId)) {
			return "Invalid payport extraId";
		}
	}

	getPayportValidationMessage(payport: Payport): string | undefined {
		try {
			payport = assertType(Payport, payport, "payport");
		} catch (e) {
			return (e as Error)?.message;
		}
		return this._getPayportValidationMessage(payport);
	}

	validatePayport(payport: Payport): void {
		payport = assertType(Payport, payport, "payport");
		const message = this._getPayportValidationMessage(payport);
		if (message) {
			throw new Error(message);
		}
	}

	isValidPayport(payport: Payport): payport is Payport {
		return Payport.is(payport) && !this._getPayportValidationMessage(payport);
	}

	toMainDenomination(amount: string | number): string {
		return toMainDenominationString(amount);
	}

	toBaseDenomination(amount: string | number): string {
		return toBaseDenominationString(amount);
	}

	isValidXprv = isValidXprv;
	isValidXpub = isValidXpub;

	isValidPrivateKey = isValidPrivateKey;
	privateKeyToAddress = privateKeyToAddress;

	getFeeRateRecommendation(level: AutoFeeLevels): FeeRate {
		return { feeRate: "0", feeRateType: FeeRateType.Base };
	}

	async _retryDced<T>(fn: () => Promise<T>): Promise<T> {
		return retryIfDisconnected(fn, this.logger);
	}

	getCurrentBlockNumber() {
		return this._retryDced(async () => (await this.tronweb.trx.getCurrentBlock()).block_header.raw_data.number);
	}

	async getAddressUtxos() {
		return [];
	}

	async getAddressNextSequenceNumber() {
		return null;
	}

	protected canSweepBalanceSun(balanceSun: number): boolean {
		return balanceSun > MIN_BALANCE_SUN;
	}

	isAddressBalanceSweepable(balanceTrx: Numeric): boolean {
		return new BigNumber(balanceTrx).gt(MIN_BALANCE_TRX);
	}

	async getAddressBalance(address: string): Promise<BalanceResult> {
		try {
			const balanceSun = await this._retryDced(() => this.tronweb.trx.getBalance(address));
			const sweepable = this.canSweepBalanceSun(balanceSun);
			const confirmedBalance = toMainDenominationBigNumber(balanceSun);
			const spendableBalance = BigNumber.max(0, confirmedBalance.minus(MIN_BALANCE_TRX));
			return {
				confirmedBalance: confirmedBalance.toString(),
				unconfirmedBalance: "0",
				spendableBalance: spendableBalance.toString(),
				sweepable,
				requiresActivation: false,
				minimumBalance: String(MIN_BALANCE_TRX),
			};
		} catch (e) {
			throw toError(e);
		}
	}

	private extractTxFields(tx: TronTransaction) {
		const contractParam = (tx.raw_data?.contract?.[0]?.parameter?.value as any) ?? null;
		if (!(contractParam && typeof contractParam.amount === "number")) {
			throw new Error("Unable to get transaction");
		}

		const amountSun = contractParam.amount || 0;
		const amountTrx = this.toMainDenomination(amountSun);
		const toAddress = this.tronweb.address.fromHex(contractParam.to_address);
		const fromAddress = this.tronweb.address.fromHex(contractParam.owner_address);
		return {
			amountTrx,
			amountSun,
			toAddress,
			fromAddress,
		};
	}

	async getTransactionInfo(txid: string): Promise<TronTransactionInfo> {
		try {
			const [tx, txInfo, currentBlock] = await Promise.all([this._retryDced(() => this.tronweb.trx.getTransaction(txid)), this._retryDced(() => this.tronweb.trx.getTransactionInfo(txid)), this._retryDced(() => this.tronweb.trx.getCurrentBlock())]);

			const { amountTrx, fromAddress, toAddress } = this.extractTxFields(tx);

			const contractRet = tx.ret?.[0]?.contractRet;
			const isExecuted = contractRet === "SUCCESS";

			const block = txInfo.blockNumber || null;
			const feeTrx = this.toMainDenomination(txInfo.fee || 0);

			const currentBlockNumber = currentBlock.block_header?.raw_data?.number ?? 0;
			const confirmations = currentBlockNumber && block ? currentBlockNumber - block : 0;
			const isConfirmed = confirmations > 0;

			const confirmationTimestamp = txInfo.blockTimeStamp ? new Date(txInfo.blockTimeStamp) : null;

			let status: TransactionStatus = TransactionStatus.Pending;
			if (isConfirmed) {
				if (!isExecuted) {
					status = TransactionStatus.Failed;
				}
				status = TransactionStatus.Confirmed;
			}

			return {
				id: tx.txID,
				amount: amountTrx,
				toAddress,
				fromAddress,
				toExtraId: null,
				fromIndex: null,
				toIndex: null,
				fee: feeTrx,
				sequenceNumber: null,
				isExecuted,
				isConfirmed,
				confirmations,
				confirmationId: block ? String(block) : null,
				confirmationTimestamp,
				currentBlockNumber,
				confirmationNumber: currentBlock.blockID,
				status,
				data: {
					...tx,
					...txInfo,
					currentBlock: _.pick(currentBlock, "block_header", "blockID"),
				},
			};
		} catch (e) {
			throw toError(e);
		}
	}

	async getBlock(id?: string | number): Promise<BlockInfo> {
		try {
			const raw = await this._retryDced(() => (isUndefined(id) ? this.tronweb.trx.getCurrentBlock() : this.tronweb.trx.getBlock(id)));
			return {
				id: raw.blockID,
				height: raw.block_header.raw_data.number,
				previousId: raw.block_header.raw_data.parentHash,
				time: new Date(raw.block_header.raw_data.timestamp * 1000),
				raw,
			};
		} catch (e) {
			throw toError(e);
		}
	}

	isSupportedAddressType(addressType: string): boolean {
		return isSupportedAddressType(addressType);
	}

	getSupportedAddressTypes(): string[] {
		return getSupportedAddressTypes();
	}

	determinePathForIndex(accountIndex: number, addressType?: any): string {
		const networkType: NetworkType = this.networkType;
		const derivationPath: string = determinePathForIndex(accountIndex, addressType, networkType);
		return derivationPath;
	}

	deriveUniPubKeyForPath(seed: Buffer, derivationPath: string): string {
		const uniPubKey: string = deriveUniPubKeyForPath(seed, derivationPath);
		return uniPubKey;
	}

	async getTransactionHistory(address: string, options: GetTransactionHistoryOptions = {}): Promise<TransactionHistoryResult> {
		if (!this.isValidAddress(address)) {
			throw new Error(`Invalid ${this.coinSymbol} address: ${address}`);
		}

		const { page = 1, limit = 20, startDate, endDate, direction = "all" } = options;

		// Validate pagination parameters
		if (page < 1) {
			throw new Error("Page number must be greater than 0");
		}
		if (limit < 1 || limit > 200) {
			throw new Error("Limit must be between 1 and 200");
		}

		try {
			// TronGrid API endpoints for transaction history
			const baseUrl = this.fullNode.replace(/\/$/, ""); // Remove trailing slash
			const allTransactions: TransactionHistoryItem[] = [];

			// Convert dates to timestamps if provided
			let minTimestamp: number | undefined;
			let maxTimestamp: number | undefined;

			if (startDate) {
				const startTime = new Date(startDate);
				if (isNaN(startTime.getTime())) {
					throw new Error("Invalid startDate format");
				}
				minTimestamp = startTime.getTime();
			}

			if (endDate) {
				const endTime = new Date(endDate);
				if (isNaN(endTime.getTime())) {
					throw new Error("Invalid endDate format");
				}
				maxTimestamp = endTime.getTime();
			}

			// Fetch TRX transfers
			await this._fetchTrxTransfers(baseUrl, address, allTransactions, direction, minTimestamp, maxTimestamp);

			// Fetch TRC-20 token transfers
			await this._fetchTrc20Transfers(baseUrl, address, allTransactions, direction, minTimestamp, maxTimestamp);

			// Sort transactions by timestamp (most recent first)
			allTransactions.sort((a, b) => {
				if (!a.timestamp && !b.timestamp) return 0;
				if (!a.timestamp) return 1;
				if (!b.timestamp) return -1;
				return b.timestamp.getTime() - a.timestamp.getTime();
			});

			// Apply pagination
			const total = allTransactions.length;
			const totalPages = Math.ceil(total / limit);
			const startIndex = (page - 1) * limit;
			const endIndex = startIndex + limit;
			const paginatedTransactions = allTransactions.slice(startIndex, endIndex);

			this.logger.debug(`Returning ${paginatedTransactions.length} transactions for page ${page}/${totalPages} for address ${address}`);

			return {
				transactions: paginatedTransactions,
				page,
				limit,
				total,
				totalPages,
			};
		} catch (error) {
			this.logger.error(`Failed to get transaction history for ${this.coinSymbol} address ${address}:`, error);

			// Re-throw known errors
			if (error instanceof Error && error.message.includes("Invalid")) {
				throw error;
			}

			throw new Error(`Failed to get transaction history for ${this.coinSymbol} address ${address}: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Fetch TRX transfers using TronGrid API
	 */
	private async _fetchTrxTransfers(baseUrl: string, address: string, allTransactions: TransactionHistoryItem[], direction: string, minTimestamp?: number, maxTimestamp?: number): Promise<void> {
		try {
			// Build query parameters
			const params = new URLSearchParams({
				limit: "200", // Maximum allowed by TronGrid
				order_by: "block_timestamp,desc",
			});

			if (minTimestamp) {
				params.append("min_timestamp", minTimestamp.toString());
			}
			if (maxTimestamp) {
				params.append("max_timestamp", maxTimestamp.toString());
			}

			// Fetch sent transactions
			if (direction === "all" || direction === "sent") {
				const sentUrl = `${baseUrl}/v1/accounts/${address}/transactions?${params}`;
				const sentResponse = await this._makeHttpRequest(sentUrl);

				if (sentResponse.data && Array.isArray(sentResponse.data)) {
					for (const tx of sentResponse.data) {
						const transaction = await this._processTrxTransaction(tx, address, "sent");
						if (transaction) {
							allTransactions.push(transaction);
						}
					}
				}
			}

			// Fetch received transactions using transfers endpoint
			if (direction === "all" || direction === "received") {
				const receivedUrl = `${baseUrl}/v1/accounts/${address}/transactions/trc20?${params}`;
				const receivedResponse = await this._makeHttpRequest(receivedUrl);

				if (receivedResponse.data && Array.isArray(receivedResponse.data)) {
					for (const tx of receivedResponse.data) {
						const transaction = await this._processTrxTransaction(tx, address, "received");
						if (transaction) {
							allTransactions.push(transaction);
						}
					}
				}
			}
		} catch (error) {
			this.logger.warn(`Failed to fetch TRX transfers for address ${address}:`, error);
		}
	}

	/**
	 * Fetch TRC-20 token transfers using TronGrid API
	 */
	private async _fetchTrc20Transfers(baseUrl: string, address: string, allTransactions: TransactionHistoryItem[], direction: string, minTimestamp?: number, maxTimestamp?: number): Promise<void> {
		try {
			// Build query parameters
			const params = new URLSearchParams({
				limit: "200",
				order_by: "block_timestamp,desc",
			});

			if (minTimestamp) {
				params.append("min_timestamp", minTimestamp.toString());
			}
			if (maxTimestamp) {
				params.append("max_timestamp", maxTimestamp.toString());
			}

			const trc20Url = `${baseUrl}/v1/accounts/${address}/transactions/trc20?${params}`;
			const response = await this._makeHttpRequest(trc20Url);

			if (response.data && Array.isArray(response.data)) {
				for (const tx of response.data) {
					// Filter by direction
					const isSent = tx.from === address;
					const isReceived = tx.to === address;

					if (direction === "sent" && !isSent) continue;
					if (direction === "received" && !isReceived) continue;

					const transaction = await this._processTrc20Transaction(tx, address);
					if (transaction) {
						allTransactions.push(transaction);
					}
				}
			}
		} catch (error) {
			this.logger.warn(`Failed to fetch TRC-20 transfers for address ${address}:`, error);
		}
	}

	/**
	 * Process TRX transaction data
	 */
	private async _processTrxTransaction(tx: any, address: string, direction: string): Promise<TransactionHistoryItem | null> {
		try {
			// Extract transaction details
			const txId = tx.txID;
			const timestamp = tx.block_timestamp ? new Date(tx.block_timestamp) : null;

			// Get contract info
			const contract = tx.raw_data?.contract?.[0];
			if (!contract || contract.type !== "TransferContract") {
				return null; // Skip non-transfer transactions
			}

			const contractParam = contract.parameter?.value;
			if (!contractParam) {
				return null;
			}

			const fromAddress = this.tronweb.address.fromHex(contractParam.owner_address);
			const toAddress = this.tronweb.address.fromHex(contractParam.to_address);
			const amountSun = contractParam.amount || 0;
			const amount = this.toMainDenomination(amountSun);

			// Determine if this is sent or received from perspective of queried address
			const isSent = fromAddress === address;
			const isReceived = toAddress === address;

			// Skip if transaction doesn't involve the address
			if (!isSent && !isReceived) {
				return null;
			}

			// Get current block for confirmation calculation
			const currentBlock = await this.getCurrentBlockNumber();
			const blockNumber = tx.blockNumber || 0;
			const confirmations = currentBlock && blockNumber ? Math.max(0, currentBlock - blockNumber) : 0;

			// Determine status
			const contractRet = tx.ret?.[0]?.contractRet;
			let status: "pending" | "confirmed" | "failed" = "pending";

			if (blockNumber > 0) {
				status = contractRet === "SUCCESS" ? "confirmed" : "failed";
			}

			return {
				id: txId,
				amount,
				fee: tx.fee ? this.toMainDenomination(tx.fee) : "0",
				fromAddress,
				toAddress,
				timestamp,
				confirmations,
				isConfirmed: blockNumber > 0 && contractRet === "SUCCESS",
				status,
			};
		} catch (error) {
			this.logger.warn(`Failed to process TRX transaction:`, error);
			return null;
		}
	}

	/**
	 * Process TRC-20 token transaction data
	 */
	private async _processTrc20Transaction(tx: any, address: string): Promise<TransactionHistoryItem | null> {
		try {
			const txId = tx.transaction_id;
			const timestamp = tx.block_timestamp ? new Date(tx.block_timestamp) : null;
			const fromAddress = tx.from;
			const toAddress = tx.to;
			const tokenAddress = tx.token_info?.address;
			const tokenSymbol = tx.token_info?.symbol || "Unknown";
			const tokenDecimals = tx.token_info?.decimals || 0;

			// Convert token amount to proper decimal representation
			const rawAmount = tx.value || "0";
			const amount = new BigNumber(rawAmount).dividedBy(new BigNumber(10).pow(tokenDecimals)).toString();

			// Get confirmation details
			const currentBlock = await this.getCurrentBlockNumber();
			const blockNumber = tx.block_number || 0;
			const confirmations = currentBlock && blockNumber ? Math.max(0, currentBlock - blockNumber) : 0;

			// Determine status based on block confirmation
			const status: "pending" | "confirmed" | "failed" = blockNumber > 0 ? "confirmed" : "pending";

			return {
				id: txId,
				amount,
				fee: "0", // TRC-20 transfers don't have direct fees visible
				fromAddress,
				toAddress,
				timestamp,
				confirmations,
				isConfirmed: blockNumber > 0,
				status,
			};
		} catch (error) {
			this.logger.warn(`Failed to process TRC-20 transaction:`, error);
			return null;
		}
	}

	/**
	 * Make HTTP request to TronGrid API
	 */
	private async _makeHttpRequest(url: string): Promise<any> {
		try {
			// Use fetch API or implement HTTP client
			const response = await fetch(url, {
				method: "GET",
				headers: {
					Accept: "application/json",
					"Content-Type": "application/json",
				},
			});

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}: ${response.statusText}`);
			}

			return await response.json();
		} catch (error) {
			if (error instanceof Error) {
				throw new Error(`TronGrid API request failed: ${error.message}`);
			}
			throw new Error("TronGrid API request failed: Unknown error");
		}
	}
}
