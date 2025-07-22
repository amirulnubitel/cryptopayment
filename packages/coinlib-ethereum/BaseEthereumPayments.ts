import * as EthereumTx from "@ethereumjs/tx";
import { Common as EjsCommon, Chain, Mainnet, Sepolia, createCustomCommon } from "@ethereumjs/common";
// TransactionConfig has been moved in web3 v4, use a local interface instead
interface TransactionConfig {
	from?: string;
	to?: string;
	value?: string | number;
	gas?: string | number;
	gasPrice?: string | number;
	data?: string;
	nonce?: number;
}
import {
	BalanceResult,
	BasePayments,
	TransactionStatus,
	FeeLevel,
	FeeOption,
	FeeRateType,
	FeeOptionCustom,
	Payport,
	FromTo,
	ResolveablePayport,
	PaymentsError,
	PaymentsErrorCode,
	CreateTransactionOptions as TransactionOptions,
	PayportOutput,
	AutoFeeLevels,
	DEFAULT_MAX_FEE_PERCENT,
	BigNumber,
	DerivablePayport,
} from "../coinlib-common/index.js";
import { isType, isMatchingError, Numeric } from "../ts-common/index.js";
// import request from 'request-promise-native'
import fetch from "node-fetch";

import { EthereumTransactionInfo, EthereumUnsignedTransaction, EthereumSignedTransaction, EthereumBroadcastResult, BaseEthereumPaymentsConfig, EthereumResolvedFeeOption, EthereumTransactionOptions, EthTxType, EthereumUnsignedTxData } from "./types.js";
import { DEFAULT_FEE_LEVEL, ETHEREUM_TRANSFER_COST, TOKEN_WALLET_DATA, DEPOSIT_KEY_INDEX, TOKEN_PROXY_DATA } from "./constants.js";
import { EthereumPaymentsUtils } from "./EthereumPaymentsUtils.js";
import { buffToHex, hexToBuff, numericToHex, strip0x } from "./utils.js";

export abstract class BaseEthereumPayments<Config extends BaseEthereumPaymentsConfig> extends EthereumPaymentsUtils implements BasePayments<Config, EthereumUnsignedTransaction, EthereumSignedTransaction, EthereumBroadcastResult, EthereumTransactionInfo> {
	private config: Config;
	private ejsCommon: EjsCommon;
	public depositKeyIndex: number;

	constructor(config: Config) {
		super(config);
		this.config = config;
		this.depositKeyIndex = typeof config.depositKeyIndex === "undefined" ? DEPOSIT_KEY_INDEX : config.depositKeyIndex;
		const { chainId } = this.networkConstants;
		// Use the proper @ethereumjs/common v10+ API with predefined chains or custom chains
		this.ejsCommon = this.createCommonFromChainId(chainId);
	}

	private createCommonFromChainId(chainId: number): EjsCommon {
		switch (chainId) {
			case 1:
				return new EjsCommon({ chain: Mainnet });
			case 11155111:
				return new EjsCommon({ chain: Sepolia });
			default:
				// For unsupported chainIds, create a custom chain based on Mainnet
				return createCustomCommon({ chainId }, Mainnet);
		}
	}

	getFullConfig(): Config {
		return this.config;
	}

	abstract getPublicConfig(): Config;

	async resolvePayport(payport: ResolveablePayport): Promise<Payport> {
		// NOTE: this type of nesting suggests to revise payport as an abstraction
		if (typeof payport === "number") {
			return this.getPayport(payport);
		} else if (typeof payport === "string") {
			return { address: this.standardizeAddressOrThrow(payport) };
		} else if (DerivablePayport.is(payport)) {
			return this.getPayport(payport.index);
		} else if (this.isValidPayport(payport)) {
			return { ...payport, address: this.standardizeAddressOrThrow(payport.address) };
		}
		return { address: "" };
		// throw new Error(`Invalid ${this.networkName} payport: ${JSON.stringify(payport)}`)
	}

	async resolveFromTo(from: number, to: ResolveablePayport): Promise<FromTo> {
		const fromPayport = await this.getPayport(from);
		const toPayport = await this.resolvePayport(to);
		return {
			fromAddress: fromPayport.address,
			fromIndex: from,
			fromExtraId: fromPayport.extraId,
			fromPayport,
			toAddress: toPayport.address,
			toIndex: typeof to === "number" ? to : null,
			toExtraId: toPayport.extraId,
			toPayport,
		};
	}

	async resolveFeeOption(feeOption: FeeOption, amountOfGas: number = ETHEREUM_TRANSFER_COST): Promise<EthereumResolvedFeeOption> {
		if (new BigNumber(amountOfGas).dp()! > 0) {
			// throw new Error(`Amount of gas must be a whole number ${amountOfGas}`)
		}
		return isType(FeeOptionCustom, feeOption) ? this.resolveCustomFeeOption(feeOption, amountOfGas) : this.resolveLeveledFeeOption(feeOption.feeLevel, amountOfGas);
	}

	resolveCustomFeeOption(feeOption: FeeOptionCustom, amountOfGas: number): EthereumResolvedFeeOption {
		const { feeRate, feeRateType } = feeOption;

		// Determine the gas price first
		let gasPrice: BigNumber;
		if (feeRateType === FeeRateType.BasePerWeight) {
			gasPrice = new BigNumber(feeRate);
		} else {
			const feeRateBase = feeRateType === FeeRateType.Main ? this.toBaseDenominationBigNumberNative(feeRate) : new BigNumber(feeRate);
			gasPrice = feeRateBase.dividedBy(amountOfGas);
		}
		gasPrice = gasPrice.dp(0, BigNumber.ROUND_DOWN); // Round down to avoid exceeding target

		// Calculate the actual total fees after gas price is rounded
		const feeBase = gasPrice.multipliedBy(amountOfGas);
		const feeMain = this.toMainDenominationBigNumberNative(feeBase);

		return {
			targetFeeRate: feeOption.feeRate,
			targetFeeLevel: FeeLevel.Custom,
			targetFeeRateType: feeOption.feeRateType,
			feeBase: feeBase.toFixed(),
			feeMain: feeMain.toFixed(),
			gasPrice: gasPrice.toFixed(),
		};
	}

	async resolveLeveledFeeOption(feeLevel: AutoFeeLevels = DEFAULT_FEE_LEVEL, amountOfGas: number): Promise<EthereumResolvedFeeOption> {
		const gasPrice = new BigNumber(await this.networkData.getGasPrice(feeLevel));
		const feeBase = gasPrice.multipliedBy(amountOfGas).toFixed();

		return {
			targetFeeRate: gasPrice.toFixed(),
			targetFeeLevel: feeLevel,
			targetFeeRateType: FeeRateType.BasePerWeight,
			feeBase,
			feeMain: this.toMainDenominationNative(feeBase),
			gasPrice: gasPrice.toFixed(),
		};
	}

	abstract getAccountIds(): string[];

	abstract getAccountId(index: number): string;

	requiresBalanceMonitor() {
		return false;
	}

	async getAvailableUtxos() {
		return [];
	}

	async getUtxos() {
		return [];
	}

	usesSequenceNumber() {
		return true;
	}

	usesUtxos() {
		return false;
	}

	abstract getPayport(index: number): Promise<Payport>;

	abstract getPrivateKey(index: number): Promise<string>;

	async getBalance(resolveablePayport: ResolveablePayport): Promise<BalanceResult> {
		const payport = await this.resolvePayport(resolveablePayport);
		return this.getAddressBalance(payport.address);
	}

	async isSweepableBalance(balance: Numeric) {
		return this.isAddressBalanceSweepable(balance);
	}

	async getNextSequenceNumber(payport: ResolveablePayport) {
		const resolvedPayport = await this.resolvePayport(payport);
		return this.getAddressNextSequenceNumber(resolvedPayport.address);
	}

	/**
	 * Get the next sequence number (nonce) with fresh blockchain data.
	 * Useful for recovering from "nonce too low" errors.
	 */
	async getNextSequenceNumberFresh(payport: ResolveablePayport) {
		const resolvedPayport = await this.resolvePayport(payport);
		return this.getAddressNextSequenceNumberFresh(resolvedPayport.address);
	}

	async createTransaction(from: number, to: ResolveablePayport, amountEth: string, options: EthereumTransactionOptions = {}): Promise<EthereumUnsignedTransaction> {
		// this.logger.debug('createTransaction', from, to, amountEth)

		return this.createTransactionObject(from, to, amountEth, options);
	}

	/**
	 * Create a transaction with automatic nonce conflict resolution.
	 * If a nonce collision is detected, it will automatically retry with a fresh nonce.
	 */
	async createTransactionWithNonceRecovery(from: number, to: ResolveablePayport, amountEth: string, options: EthereumTransactionOptions = {}): Promise<EthereumUnsignedTransaction> {
		try {
			return await this.createTransactionObject(from, to, amountEth, options);
		} catch (error) {
			// If there's a potential nonce issue and no explicit sequenceNumber was provided,
			// try once more with a fresh nonce
			if (!options.sequenceNumber && error instanceof Error && (error.message.includes("nonce") || error.message.includes("sequence"))) {
				console.warn(`Retrying transaction creation with fresh nonce due to: ${error.message}`);

				// Get fresh nonce and retry
				const fromPayport = await this.getPayport(from);
				const freshNonce = await this.getNextSequenceNumberFresh(fromPayport);

				const retryOptions = {
					...options,
					sequenceNumber: freshNonce.toString(),
				};

				return await this.createTransactionObject(from, to, amountEth, retryOptions);
			}
			throw error;
		}
	}

	async createServiceTransaction(from: number = this.depositKeyIndex, options: EthereumTransactionOptions = {}): Promise<EthereumUnsignedTransaction> {
		return this.createTransactionObject(from, undefined, "", options);
	}

	async createServiceTransactionWithNonceRecovery(from: number = this.depositKeyIndex, options: EthereumTransactionOptions = {}): Promise<EthereumUnsignedTransaction> {
		try {
			return await this.createTransactionObject(from, undefined, "", options);
		} catch (error) {
			if (!options.sequenceNumber && error instanceof Error && (error.message.includes("nonce") || error.message.includes("sequence"))) {
				console.warn(`Retrying service transaction creation with fresh nonce due to: ${error.message}`);

				const fromPayport = await this.getPayport(from);
				const freshNonce = await this.getNextSequenceNumberFresh(fromPayport);

				const retryOptions = {
					...options,
					sequenceNumber: freshNonce.toString(),
				};

				return await this.createTransactionObject(from, undefined, "", retryOptions);
			}
			throw error;
		}
	}

	async createJoinedTransaction(): Promise<null> {
		return null;
	}

	async createSweepTransaction(from: number | string, to: ResolveablePayport, options: EthereumTransactionOptions = {}): Promise<EthereumUnsignedTransaction> {
		return this.createTransactionObject(from as number, to, "max", options);
	}

	async createSweepTransactionWithNonceRecovery(from: number | string, to: ResolveablePayport, options: EthereumTransactionOptions = {}): Promise<EthereumUnsignedTransaction> {
		try {
			return await this.createTransactionObject(from as number, to, "max", options);
		} catch (error) {
			if (!options.sequenceNumber && error instanceof Error && (error.message.includes("nonce") || error.message.includes("sequence"))) {
				console.warn(`Retrying sweep transaction creation with fresh nonce due to: ${error.message}`);

				const fromPayport = await this.getPayport(from as number);
				const freshNonce = await this.getNextSequenceNumberFresh(fromPayport);

				const retryOptions = {
					...options,
					sequenceNumber: freshNonce.toString(),
				};

				return await this.createTransactionObject(from as number, to, "max", retryOptions);
			}
			throw error;
		}
	}

	async createMultiOutputTransaction(from: number, to: PayportOutput[], options: TransactionOptions = {}): Promise<null> {
		return null;
	}

	async createMultiInputTransaction(from: number[], to: PayportOutput[], options: TransactionOptions = {}): Promise<null> {
		return null;
	}

	async signTransaction(unsignedTx: EthereumUnsignedTransaction): Promise<EthereumSignedTransaction> {
		const fromPrivateKey = await this.getPrivateKey(unsignedTx.fromIndex!);
		const privateKeyBuffer = hexToBuff(fromPrivateKey);

		const { to, value, gas, gasPrice, nonce, data } = unsignedTx.data;

		// Helper function to properly format hex values with even length
		const formatHex = (val: string | undefined): string => {
			if (!val || val === "0x0" || val === "0") return "0x0";
			const cleanVal = val.replace(/^0x/i, "");
			const hexVal = BigInt("0x" + cleanVal).toString(16);
			// Ensure even length hex string
			return "0x" + (hexVal.length % 2 ? "0" + hexVal : hexVal);
		};

		const txData: any = {
			to: to || undefined, // Don't include empty string addresses
			value: formatHex(value),
			gasLimit: formatHex(gas) || "0x5208", // Default to 21000 gas for simple transfer
			gasPrice: formatHex(gasPrice) || "0x3b9aca00", // Default gas price (1 gwei)
			nonce: formatHex(nonce),
			data: data || "0x",
		};

		const tx = new (EthereumTx.LegacyTx as any)(txData, { common: this.ejsCommon }).sign(privateKeyBuffer);

		if (!tx.verifySignature()) {
			throw new Error("Failed to verify signTransaction signature");
		}

		const serializedTx = tx.serialize();

		// Convert Uint8Array to Buffer if necessary
		const txBuffer = Buffer.isBuffer(serializedTx) ? serializedTx : Buffer.from(serializedTx);
		const txHex = buffToHex(txBuffer);

		const result: EthereumSignedTransaction = {
			...unsignedTx,
			id: buffToHex(Buffer.from(tx.hash())),
			status: TransactionStatus.Signed,
			data: {
				...tx.toJSON(),
				hex: txHex,
			},
		};
		return result;
	}

	private sendTransactionWithoutConfirmation(txHex: string): Promise<string> {
		return this._retryDced(
			() =>
				new Promise((resolve, reject) => {
					// Ensure the transaction hex is properly formatted
					const cleanTxHex = txHex.startsWith("0x") ? txHex : `0x${txHex}`;

					// Validate hex format and even length before sending
					if (!/^0x[0-9a-fA-F]*$/.test(cleanTxHex)) {
						reject(new Error("Invalid transaction hex format"));
						return;
					}

					// Check for even length (excluding 0x prefix)
					const hexData = cleanTxHex.slice(2);
					if (hexData.length % 2 !== 0) {
						reject(new Error("Transaction hex must have even length"));
						return;
					}

					// Use sendSignedTransaction with proper error handling for Web3.js v4
					try {
						const promiEvent = this.eth.sendSignedTransaction(cleanTxHex);

						// Handle the 'transactionHash' event to get the hash immediately
						// without waiting for confirmation
						promiEvent
							.once("transactionHash", (hash: string) => {
								resolve(hash);
							})
							.catch((reason: unknown) => {
								const error = reason instanceof Error ? reason : new Error(String(reason));
								// Check if this is a timeout error but we already got the hash
								if (error.message.includes("TransactionPollingTimeoutError") || error.message.includes("not mined within")) {
									// If we already resolved with the hash, this is expected behavior
									console.warn(`Transaction broadcast timeout (expected): ${error.message}`);
									return;
								}
								reject(error);
							});

						// Fallback: if no transactionHash event is emitted, use the promise directly
						// but handle timeout errors gracefully
						promiEvent
							.then((receipt: any) => {
								if (receipt && receipt.transactionHash) {
									resolve(receipt.transactionHash);
								}
							})
							.catch((reason: unknown) => {
								const error = reason instanceof Error ? reason : new Error(String(reason));
								// Only reject if we haven't already resolved with the hash
								if (error.message.includes("TransactionPollingTimeoutError") || error.message.includes("not mined within")) {
									// For timeout errors, try to extract the hash from error details
									const hashMatch = error.message.match(/0x[a-fA-F0-9]{64}/);
									if (hashMatch) {
										resolve(hashMatch[0]);
										return;
									}
									// If no hash found, this is a real timeout error
									reject(new Error(`Transaction broadcast timed out: ${error.message}`));
								} else {
									reject(error);
								}
							});
					} catch (syncError) {
						reject(syncError);
					}
				})
		);
	}

	/**
	 * Alternative broadcast method that uses the provider directly to avoid Web3.js timeout issues
	 */
	private async sendTransactionRaw(txHex: string): Promise<string> {
		const cleanTxHex = txHex.startsWith("0x") ? txHex : `0x${txHex}`;

		// Validate hex format
		if (!/^0x[0-9a-fA-F]*$/.test(cleanTxHex)) {
			throw new Error("Invalid transaction hex format");
		}

		// Check for even length (excluding 0x prefix)
		const hexData = cleanTxHex.slice(2);
		if (hexData.length % 2 !== 0) {
			throw new Error("Transaction hex must have even length");
		}

		try {
			// Use the provider directly to send the raw transaction
			const provider = this.eth.currentProvider;

			if (provider && typeof (provider as any).request === "function") {
				// For modern providers (like MetaMask, HTTP providers with request method)
				const result = await (provider as any).request({
					method: "eth_sendRawTransaction",
					params: [cleanTxHex],
				});
				return result;
			} else if (provider && typeof (provider as any).send === "function") {
				// For older providers with send method
				return new Promise((resolve, reject) => {
					(provider as any).send(
						{
							jsonrpc: "2.0",
							id: Date.now(),
							method: "eth_sendRawTransaction",
							params: [cleanTxHex],
						},
						(error: any, result: any) => {
							if (error) {
								reject(error);
							} else if (result.error) {
								reject(new Error(result.error.message || "Transaction failed"));
							} else {
								resolve(result.result);
							}
						}
					);
				});
			} else {
				throw new Error("Provider does not support direct transaction sending");
			}
		} catch (error) {
			throw new Error(`Failed to send raw transaction: ${(error as Error).message}`);
		}
	}

	async broadcastTransaction(tx: EthereumSignedTransaction): Promise<EthereumBroadcastResult> {
		if (tx.status !== TransactionStatus.Signed) {
			throw new Error(`Tx ${tx.id} has not status ${TransactionStatus.Signed}`);
		}

		try {
			if (this.config.blockbookNode) {
				const url = `${this.config.blockbookNode}/api/sendtx/${tx.data.hex}`;
				fetch(url)
					.then((res) => res.json())
					.then((data) => console.log(`Successful secondary broadcast to blockbook ethereum ${(data as any).result}`))
					.catch((e) => {
						const error = e as Error;
						console.log(`Failed secondary broadcast to blockbook ethereum ${tx.id}: ${url} - ${error.message}`);
					});
			}

			let txId: string;
			try {
				// Try the primary broadcast method first
				txId = await this.sendTransactionWithoutConfirmation(tx.data.hex);
			} catch (primaryError) {
				// If primary method fails with timeout error, try the raw method
				if ((primaryError as Error).message.includes("TransactionPollingTimeoutError") || (primaryError as Error).message.includes("not mined within") || (primaryError as Error).message.includes("timeout")) {
					console.warn("Primary broadcast method timed out, trying raw method...");
					try {
						txId = await this.sendTransactionRaw(tx.data.hex);
						console.log("Successfully broadcast using raw method");
					} catch (rawError) {
						console.error("Raw method also failed, throwing original error");
						throw primaryError; // Throw the original error for better context
					}
				} else {
					throw primaryError; // Re-throw non-timeout errors immediately
				}
			}

			return {
				id: txId,
			};
		} catch (e) {
			const error = e as Error;
			if (isMatchingError(error, ["already known"])) {
				console.log(`Ethereum broadcast tx already known ${tx.id}`);
				return {
					id: tx.id || "",
				};
			}
			if (isMatchingError(error, ["nonce too low"])) {
				// Get current blockchain nonce to provide helpful context
				let currentNonce: number | null = null;
				try {
					const nonce = await this.getAddressNextSequenceNumber(tx.fromAddress);
					currentNonce = typeof nonce === "string" ? parseInt(nonce, 10) : nonce;
				} catch (nonceError) {
					// If we can't get the current nonce, that's okay, just use the original error
				}

				const txNonce = tx.sequenceNumber;
				const errorMessage = currentNonce !== null ? `Transaction nonce ${txNonce} is too low. Current blockchain nonce is ${currentNonce}. Please recreate the transaction with the correct nonce.` : `Transaction nonce ${txNonce} is too low. ${error.message}`;

				throw new PaymentsError(PaymentsErrorCode.TxSequenceCollision, errorMessage);
			}
			throw new Error(`Ethereum broadcast tx unsuccessful: ${error.message}`);
		}
	}

	/**
	 * Broadcast transaction with automatic retry on nonce collision.
	 * If a "nonce too low" error occurs, this method can help by providing detailed error information.
	 */
	async broadcastTransactionWithRetry(tx: EthereumSignedTransaction, maxRetries: number = 1): Promise<EthereumBroadcastResult> {
		let lastError: Error | null = null;

		for (let attempt = 0; attempt <= maxRetries; attempt++) {
			try {
				return await this.broadcastTransaction(tx);
			} catch (error) {
				lastError = error as Error;

				// Only retry on nonce collision and if we have attempts left
				if (attempt < maxRetries && error instanceof PaymentsError && error.code === PaymentsErrorCode.TxSequenceCollision) {
					console.warn(`Broadcast attempt ${attempt + 1} failed with nonce collision. Transaction may need to be recreated with fresh nonce.`);
					continue;
				}

				// Re-throw if it's not a nonce collision or we've exhausted retries
				throw error;
			}
		}

		// This should never be reached, but TypeScript requires it
		throw lastError || new Error("Broadcast failed after retries");
	}

	/**
	 * Enhanced broadcast method specifically designed to handle Web3.js timeout issues
	 */
	async broadcastTransactionSafe(tx: EthereumSignedTransaction): Promise<EthereumBroadcastResult> {
		if (tx.status !== TransactionStatus.Signed) {
			throw new Error(`Tx ${tx.id} has not status ${TransactionStatus.Signed}`);
		}

		console.log("🚀 Broadcasting transaction with enhanced error handling...");

		try {
			// Try the enhanced broadcast first
			const result = await this.broadcastTransaction(tx);
			console.log("✅ Transaction broadcast successful");
			return result;
		} catch (error) {
			console.warn("⚠️ Primary broadcast failed, analyzing error...");

			const errorMessage = (error as Error).message;

			// Handle specific Web3.js v4 timeout errors
			if (errorMessage.includes("TransactionPollingTimeoutError") || errorMessage.includes("not mined within") || errorMessage.includes("timeout")) {
				console.log("🔄 Detected timeout error, attempting direct broadcast...");

				try {
					const txId = await this.sendTransactionRaw(tx.data.hex);
					console.log("✅ Direct broadcast successful");
					return { id: txId };
				} catch (rawError) {
					console.error("❌ Direct broadcast also failed");
					throw new Error(`Broadcast failed with timeout. Original: ${errorMessage}, Raw: ${(rawError as Error).message}`);
				}
			}

			// Handle nonce collision errors with better context
			if (errorMessage.includes("nonce too low")) {
				try {
					const currentNonce = await this.getAddressNextSequenceNumber(tx.fromAddress);
					const enhancedMessage = `Nonce collision: Transaction nonce ${tx.sequenceNumber} is too low. Current nonce: ${currentNonce}. Please recreate transaction with correct nonce.`;
					throw new PaymentsError(PaymentsErrorCode.TxSequenceCollision, enhancedMessage);
				} catch (nonceError) {
					throw new PaymentsError(PaymentsErrorCode.TxSequenceCollision, errorMessage);
				}
			}

			// Re-throw other errors as-is
			throw error;
		}
	}

	/**
	 * Comprehensive transaction flow with nonce collision recovery.
	 * Creates, signs, and broadcasts a transaction with automatic retry on nonce issues.
	 */
	async createSignAndBroadcastTransaction(
		from: number,
		to: ResolveablePayport,
		amountEth: string,
		options: EthereumTransactionOptions = {}
	): Promise<{
		unsignedTx: EthereumUnsignedTransaction;
		signedTx: EthereumSignedTransaction;
		broadcastResult: EthereumBroadcastResult;
	}> {
		let unsignedTx: EthereumUnsignedTransaction;

		try {
			// Try normal creation first
			unsignedTx = await this.createTransactionWithNonceRecovery(from, to, amountEth, options);
		} catch (error) {
			console.error(`Failed to create transaction: ${(error as Error).message}`);
			throw error;
		}

		let signedTx: EthereumSignedTransaction;
		try {
			signedTx = await this.signTransaction(unsignedTx);
		} catch (error) {
			console.error(`Failed to sign transaction: ${(error as Error).message}`);
			throw error;
		}

		let broadcastResult: EthereumBroadcastResult;
		try {
			broadcastResult = await this.broadcastTransactionWithRetry(signedTx);
		} catch (error) {
			console.error(`Failed to broadcast transaction: ${(error as Error).message}`);
			throw error;
		}

		return {
			unsignedTx,
			signedTx,
			broadcastResult,
		};
	}

	/** Helper for determining what gas limit should be used when creating tx. Prefer provided option over estimate. */
	protected async gasOptionOrEstimate(options: EthereumTransactionOptions, txObject: TransactionConfig, txType: EthTxType): Promise<number> {
		if (options.gas) {
			return new BigNumber(options.gas).dp(0, BigNumber.ROUND_UP).toNumber();
		}
		return this.networkData.estimateGas(txObject, txType);
	}

	private async createTransactionObject(from: number, to: ResolveablePayport | undefined, amountNative: string, options: EthereumTransactionOptions = {}): Promise<EthereumUnsignedTransaction> {
		const serviceFlag = amountNative === "" && typeof to === "undefined";
		const sweepFlag = amountNative === "max";
		const txType = serviceFlag ? "CONTRACT_DEPLOY" : "ETHEREUM_TRANSFER";

		const fromPayport = await this.getPayport(from);
		const toPayport = serviceFlag ? { address: "" } : await this.resolvePayport(to as ResolveablePayport);
		const toIndex = typeof to === "number" ? to : null;

		const txConfig: Pick<EthereumUnsignedTxData, "from" | "to" | "data"> = {
			from: fromPayport.address,
		};
		if (serviceFlag) {
			if (options.data) {
				txConfig.data = options.data;
			} else if (options.proxyAddress) {
				txConfig.data = TOKEN_PROXY_DATA.replace(/<address to proxy>/g, strip0x(options.proxyAddress).toLowerCase());
			} else {
				txConfig.data = TOKEN_WALLET_DATA;
			}
		}

		if (toPayport.address) {
			txConfig.to = toPayport.address;
		}

		const amountOfGas = await this.gasOptionOrEstimate(options, txConfig, txType);
		const feeOption = await this.resolveFeeOption(options, amountOfGas);

		const { confirmedBalance: balanceNative } = await this.getBalance(fromPayport);
		const nonce = options.sequenceNumber || (await this.getNextSequenceNumber(fromPayport.address));

		const { feeMain, feeBase } = feeOption;
		const feeWei = new BigNumber(feeBase);
		const maxFeePercent = new BigNumber(options.maxFeePercent ?? DEFAULT_MAX_FEE_PERCENT);
		const balanceWei = this.toBaseDenominationBigNumberNative(balanceNative);
		let amountWei: BigNumber = new BigNumber(0);

		if (balanceWei.eq(0)) {
			throw new PaymentsError(PaymentsErrorCode.TxInsufficientBalance, `${fromPayport.address} No balance available (${balanceNative})`);
		}

		if (sweepFlag) {
			amountWei = balanceWei.minus(feeWei);
			if (balanceWei.isLessThan(feeWei)) {
				throw new PaymentsError(PaymentsErrorCode.TxFeeTooHigh, `${fromPayport.address} Insufficient balance (${balanceNative}) to pay sweep fee of ${feeMain}`);
			}
			if (feeWei.gt(maxFeePercent.times(balanceWei))) {
				throw new PaymentsError(PaymentsErrorCode.TxFeeTooHigh, `${fromPayport.address} Sweep fee (${feeMain}) exceeds max fee percent (${maxFeePercent}%) of address balance (${balanceNative})`);
			}
		} else if (!sweepFlag && !serviceFlag) {
			amountWei = this.toBaseDenominationBigNumberNative(amountNative);
			if (amountWei.plus(feeWei).isGreaterThan(balanceWei)) {
				throw new PaymentsError(PaymentsErrorCode.TxInsufficientBalance, `${fromPayport.address} Insufficient balance (${balanceNative}) to send ${amountNative} including fee of ${feeOption.feeMain}`);
			}
			if (feeWei.gt(maxFeePercent.times(amountWei))) {
				throw new PaymentsError(PaymentsErrorCode.TxFeeTooHigh, `${fromPayport.address} Sweep fee (${feeMain}) exceeds max fee percent (${maxFeePercent}%) of send amount (${amountNative})`);
			}
		} else {
			if (balanceWei.isLessThan(feeWei)) {
				throw new PaymentsError(PaymentsErrorCode.TxFeeTooHigh, `${fromPayport.address} Insufficient balance (${balanceNative}) to pay contract deploy fee of ${feeOption.feeMain}`);
			}
		}

		const txData: EthereumUnsignedTxData = {
			...txConfig,
			value: numericToHex(amountWei),
			gas: numericToHex(amountOfGas),
			gasPrice: numericToHex(feeOption.gasPrice),
			nonce: numericToHex(nonce),
		};

		const result: EthereumUnsignedTransaction = {
			id: null,
			status: TransactionStatus.Unsigned,
			fromAddress: fromPayport.address,
			fromIndex: from,
			toAddress: serviceFlag ? "" : toPayport.address,
			toIndex,
			toExtraId: null,
			amount: serviceFlag ? "" : this.toMainDenomination(amountWei),
			fee: feeOption.feeMain,
			targetFeeLevel: feeOption.targetFeeLevel,
			targetFeeRate: feeOption.targetFeeRate,
			targetFeeRateType: feeOption.targetFeeRateType,
			weight: amountOfGas,
			sequenceNumber: nonce.toString(),
			data: txData,
		};
		// this.logger.debug('createTransactionObject result', result)
		return result;
	}
}

export default BaseEthereumPayments;
