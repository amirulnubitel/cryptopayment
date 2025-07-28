/**
 * Integration example showing how to use the coinlib payment system
 * for building cryptocurrency payment applications
 *
 * This example demonstrates:
 * 1. How to initialize CoinPayments with multiple cryptocurrencies
 * 2. How to create and manage wallets for different coins
 * 3. How to perform transactions across different networks
 * 4. Best practices for error handling and configuration
 */

import {
	CoinPayments,
	NetworkType,
	BaseSignedTransaction,
	BaseUnsignedTransaction,
	BaseBroadcastResult,
	BaseTransactionInfo,
	BaseConfig,
	BalanceResult,
	PaymentsInterface,
	TransactionHistoryItem,
	TransactionHistoryResult,
	SupportedCoinPaymentsSymbol,
	GetTransactionHistoryOptions,
	TransactionStatus,
	bip39,
	FeeLevel,
} from "../packages/coinlib/index.js";
// import coinConfig from "../../json/coin-supported.json";

export interface GeneratedWallet {
	currency: string;
	name: string;
	address: string;
	privateKey?: string;
	publicKey?: string;
	mnemonic?: string;
	derivationPath?: string;
	network: string;
	extraId?: string; // For coins like XRP that require destination tags
	wif?: string; // Wallet Import Format (for Bitcoin-like coins)
}

export interface TransactionRequest {
	fromIndex: number; // Index in HD wallet for the from address
	toAddress: string;
	amount: string;
	symbol: SupportedCoinPaymentsSymbol;
	feeRate?: number | string; // Can be a number for specific rate or string for fee level (low, medium, high)
	extraId?: string; // For coins like XRP that require destination tags
}

// (type parameter) UnsignedTransaction in BasePayments<Config extends BaseConfig, UnsignedTransaction extends BaseUnsignedTransaction, SignedTransaction extends BaseSignedTransaction, BroadcastResult extends BaseBroadcastResult, TransactionInfo extends BaseTransactionInfo>

export interface TransactionDetails {
	txid: string;
	currency: string;
	network: string;
	status: "pending" | "confirmed" | "failed" | "not_found";
	confirmations: number;
	amount?: string;
	fromAddress?: string;
	toAddress?: string;
	fee?: string;
	blockHeight?: number;
	blockHash?: string;
	timestamp?: string;
	error?: string;
}

export interface TransactionCheckRequest {
	transactions: Array<{
		txid: string;
		currency: SupportedCoinPaymentsSymbol;
	}>;
}

export class WalletService {
	private coinPayments: CoinPayments;
	private config: BaseConfig & { mnemonic?: string };

	constructor(config: BaseConfig & { mnemonic?: string }) {
		this.config = config;
		this.coinPayments = this.initializeCoinPayments();
	}

	/**
	 * Initialize CoinPayments with configuration
	 */
	private initializeCoinPayments(): CoinPayments {
		const coinPaymentsConfig = {
			network: this.config.network,
			// Use provided mnemonic or generate a temporary one for initialization
			...(this.config.mnemonic && { seed: this.config.mnemonic }),
		};

		return new CoinPayments(coinPaymentsConfig);
	}

	/**
	 * Generate a new mnemonic phrase
	 * @param wordCount - Number of words in the mnemonic (12, 15, 18, 21, or 24)
	 */
	generateMnemonic(wordCount: 12 | 15 | 18 | 21 | 24 = 12): string {
		// Map word count to entropy bits
		const entropyBits = {
			12: 128, // 12 words = 128 bits of entropy
			15: 160, // 15 words = 160 bits of entropy
			18: 192, // 18 words = 192 bits of entropy
			21: 224, // 21 words = 224 bits of entropy
			24: 256, // 24 words = 256 bits of entropy
		};

		return bip39.generateMnemonic(entropyBits[wordCount]);
	}

	/**
	 * Validate a mnemonic phrase
	 */
	validateMnemonic(mnemonic: string): boolean {
		return bip39.validateMnemonic(mnemonic);
	}

	/**
	 * Extract private key from different payment implementations
	 */
	private async extractPrivateKey(payments: PaymentsInterface, index: number, coinSymbol: string): Promise<string> {
		try {
			// Method 1: Direct getPrivateKey method (HD wallets)
			if (typeof payments.getPrivateKey === "function") {
				return await payments.getPrivateKey(index);
			}

			// Method 2: KeyPair method (KeyPair wallets)
			if (typeof payments.getKeyPair === "function") {
				const keyPair = payments.getKeyPair(index);
				if (keyPair) {
					// Try WIF format first (Bitcoin-like coins)
					if (typeof keyPair.toWIF === "function") {
						return keyPair.toWIF();
					}

					// Try hex private key
					if (keyPair.privateKey) {
						if (Buffer.isBuffer(keyPair.privateKey)) {
							return keyPair.privateKey.toString("hex");
						} else if (typeof keyPair.privateKey === "string") {
							return keyPair.privateKey;
						}
					}

					// Try secretKey property (if it exists on the specific implementation)
					// eslint-disable-next-line @typescript-eslint/no-explicit-any
					const keyPairAny = keyPair as any;
					if (keyPairAny.secretKey) {
						if (Buffer.isBuffer(keyPairAny.secretKey)) {
							return keyPairAny.secretKey.toString("hex");
						} else if (typeof keyPairAny.secretKey === "string") {
							return keyPairAny.secretKey;
						}
					}
				}
			}

			// Method 3: XRP/XLM specific - proper HD derivation
			if (coinSymbol === "XRP" || coinSymbol === "XLM") {
				// Fallback to signatory method (for non-HD implementations)
				if (typeof payments.getHotSignatory === "function" && index === 0) {
					const hotSignatory = payments.getHotSignatory();
					if (hotSignatory && hotSignatory.secret) {
						if (typeof hotSignatory.secret === "string") {
							return hotSignatory.secret;
						} else if (hotSignatory.secret.privateKey) {
							const privateKey = hotSignatory.secret.privateKey;
							if (Buffer.isBuffer(privateKey)) {
								return privateKey.toString("hex");
							} else if (privateKey instanceof Uint8Array) {
								return Buffer.from(privateKey).toString("hex");
							} else {
								return privateKey as string;
							}
						}
					}
				}
				if (typeof payments.getDepositSignatory === "function" && index === 1) {
					const depositSignatory = payments.getDepositSignatory();
					if (depositSignatory && depositSignatory.secret) {
						if (typeof depositSignatory.secret === "string") {
							return depositSignatory.secret;
						} else if (depositSignatory.secret.privateKey) {
							const privateKey = depositSignatory.secret.privateKey;
							if (Buffer.isBuffer(privateKey)) {
								return privateKey.toString("hex");
							} else if (privateKey instanceof Uint8Array) {
								return Buffer.from(privateKey).toString("hex");
							} else {
								return privateKey as string;
							}
						}
					}
				}
			}
			return Promise.reject(`No method available to extract private key for ${coinSymbol} at index ${index}`);
		} catch (error) {
			console.error(`Error extracting private key for ${coinSymbol}:`, error);
			throw new Error(`Error extracting private key for ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Extract additional key data (public key, WIF) from payment implementations
	 */
	private extractKeyData(
		payments: PaymentsInterface,
		index: number,
		coinSymbol: string
	): {
		publicKey?: string;
		wif?: string;
	} {
		const result: { publicKey?: string; wif?: string } = {};

		try {
			// Try to get key pair for additional data
			if (typeof payments.getKeyPair === "function") {
				const keyPair = payments.getKeyPair(index);
				if (keyPair) {
					// Public key
					if (keyPair.publicKey) {
						if (Buffer.isBuffer(keyPair.publicKey)) {
							result.publicKey = keyPair.publicKey.toString("hex");
						} else if (typeof keyPair.publicKey === "string") {
							result.publicKey = keyPair.publicKey;
						}
					}

					// WIF (for Bitcoin-like coins)
					if (typeof keyPair.toWIF === "function") {
						result.wif = keyPair.toWIF();
					}
				}
			}

			// XRP/XLM specific - proper HD derivation
			if (coinSymbol === "XRP" || coinSymbol === "XLM") {
				// Fallback to signatory method (for non-HD implementations)
				if (typeof payments.getHotSignatory === "function" && index === 0) {
					const hotSignatory = payments.getHotSignatory();
					if (hotSignatory && hotSignatory.secret && typeof hotSignatory.secret === "object" && hotSignatory.secret.publicKey) {
						const publicKey = hotSignatory.secret.publicKey;
						if (typeof publicKey === "string") {
							result.publicKey = publicKey;
						} else if (Buffer.isBuffer(publicKey)) {
							result.publicKey = publicKey.toString("hex");
						} else if (publicKey instanceof Uint8Array) {
							result.publicKey = Buffer.from(publicKey).toString("hex");
						}
					}
				}
				if (typeof payments.getDepositSignatory === "function" && index === 1) {
					const depositSignatory = payments.getDepositSignatory();
					if (depositSignatory && depositSignatory.secret && typeof depositSignatory.secret === "object" && depositSignatory.secret.publicKey) {
						const publicKey = depositSignatory.secret.publicKey;
						if (typeof publicKey === "string") {
							result.publicKey = publicKey;
						} else if (Buffer.isBuffer(publicKey)) {
							result.publicKey = publicKey.toString("hex");
						} else if (publicKey instanceof Uint8Array) {
							result.publicKey = Buffer.from(publicKey).toString("hex");
						}
					}
				}
			}
		} catch (error) {
			console.debug(`Error extracting key data for ${coinSymbol}:`, error);
			throw new Error(`Error extracting key data for ${error instanceof Error ? error.message : "Unknown error"}`);
		}

		return result;
	}

	/**
	 * Generate wallet from mnemonic for specific coin
	 */
	async generateWalletFromMnemonic(mnemonic: string, currency: SupportedCoinPaymentsSymbol, derivationIndex: number = 0): Promise<GeneratedWallet> {
		try {
			if (!mnemonic || !bip39.validateMnemonic(mnemonic)) {
				throw new Error("Invalid mnemonic phrase");
			}

			// Check if the currency is supported
			if (!this.coinPayments.isNetworkSupported(currency)) {
				throw new Error(`Currency ${currency} is not supported on ${this.config.network} network`);
			}

			const paymentsHelper = this.coinPayments.forNetwork(currency);
			const payport = await paymentsHelper.getPayport(derivationIndex || 0);

			// Extract private key using the comprehensive method
			const privateKey = await this.extractPrivateKey(paymentsHelper, derivationIndex || 0, currency);

			// Extract additional key data (public key, WIF)
			const { publicKey, wif } = this.extractKeyData(paymentsHelper, derivationIndex || 0, currency);
			return {
				currency,
				name: this.getCoinName(currency),
				address: payport.address,
				privateKey: privateKey,
				publicKey: publicKey,
				mnemonic,
				derivationPath: `m/44'/${this.getCoinTypeFromSymbol(currency)}'/${derivationIndex || 0}'/0/0`,
				network: this.config.network === NetworkType.Testnet ? "testnet" : "mainnet",
				...(payport.extraId && { extraId: payport.extraId }), // Include extraId for coins like XRP
				...(wif && { wif }), // Include WIF format if available
			};
		} catch (error) {
			console.error(`Error generating wallet for ${currency}:`, error);
			throw new Error(`Failed to generate wallet for ${currency}: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Generate random wallet for specific coin
	 * @param symbol - Cryptocurrency symbol
	 * @param wordCount - Number of words in the mnemonic (12, 15, 18, 21, or 24)
	 */
	async generateRandomWallet(symbol: SupportedCoinPaymentsSymbol, wordCount: 12 | 15 | 18 | 21 | 24 = 12): Promise<GeneratedWallet> {
		const mnemonic = this.generateMnemonic(wordCount);
		return await this.generateWalletFromMnemonic(mnemonic, symbol);
	}

	/**
	 * Generate wallets for specific coins with custom configuration
	 * @param coins - Array of cryptocurrency symbols
	 * @param mnemonic - Optional existing mnemonic phrase
	 * @param derivationIndex - Derivation index for wallet generation
	 * @param wordCount - Number of words in the mnemonic if generating new one (12, 15, 18, 21, or 24)
	 */
	async generateSpecificCoinWallets(currencies: SupportedCoinPaymentsSymbol[], mnemonic?: string, derivationIndex: number = 0, wordCount: 12 | 15 | 18 | 21 | 24 = 12): Promise<GeneratedWallet[]> {
		const seedPhrase = mnemonic || this.generateMnemonic(wordCount);
		const wallets: GeneratedWallet[] = [];

		if (!this.validateMnemonic(seedPhrase)) {
			throw new Error("Invalid mnemonic phrase provided");
		}

		console.info(`Generating wallets for specific currencies: ${currencies.join(", ")}`);

		for (const currency of currencies) {
			try {
				// Check if coin is supported before attempting generation
				if (!this.coinPayments.isNetworkSupported(currency)) {
					console.warn(`Currency ${currency} is not supported on ${this.config.network} network, skipping`);
					continue;
				}

				const wallet = await this.generateWalletFromMnemonic(seedPhrase, currency, derivationIndex);
				wallets.push(wallet);
				console.debug(`Successfully generated ${currency} wallet: ${wallet.address}`);
			} catch (error) {
				console.error(`Failed to generate wallet for ${currency}:`, error);
				// Continue with other coins instead of failing completely
			}
		}

		if (wallets.length === 0) {
			throw new Error(`Failed to generate wallets for any of the specified currencies: ${currencies.join(", ")}`);
		}

		return wallets;
	}

	/**
	 * Get payport (address and extraId if applicable) for a specific index
	 */
	async getPayport(index: number, symbol: SupportedCoinPaymentsSymbol): Promise<{ address: string; extraId?: string }> {
		try {
			// Check if coin is supported
			if (!this.coinPayments.isNetworkSupported(symbol)) {
				throw new Error(`Currency ${symbol} is not supported on ${this.config.network} network`);
			}

			const paymentsHelper = this.coinPayments.forNetwork(symbol);

			// Initialize connection if needed
			if (typeof paymentsHelper.init === "function") {
				await paymentsHelper.init();
			}

			const payport = await paymentsHelper.getPayport(index);

			return {
				address: payport.address,
				...(payport.extraId && { extraId: payport.extraId }),
			};
		} catch (error) {
			console.error(`Error getting payport for ${symbol} at index ${index}:`, error);
			throw new Error(`Failed to get payport: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Get balance for a specific address
	 */
	async getBalance(address: string, currency: SupportedCoinPaymentsSymbol): Promise<BalanceResult & { address: string; currency: SupportedCoinPaymentsSymbol }> {
		try {
			// const isSupported = this.isCoinSupportedNetwork(currency);
			// if (!isSupported) {
			// 	throw new Error(`Currency ${currency} is not supported on network ${this.config.network}`);
			// }
			const paymentsHelper = this.coinPayments.forNetwork(currency, {
				tokenAddress: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
				symbol: "USDC",
				name: "USD Coin (ERC-20)",
				decimals: 18,
			});
			const balance = await paymentsHelper.getBalance({ address });

			return { address, currency, ...balance };
		} catch (error) {
			console.error(`Error getting balance for ${currency} address ${address}:`, error);
			throw new Error(`Failed to get balance: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Get balances for multiple addresses/coins
	 */
	async getMultipleBalances(addresses: Array<{ address: string; currency: SupportedCoinPaymentsSymbol }>): Promise<BalanceResult[]> {
		const balances: BalanceResult[] = [];

		const balancePromises = addresses.map(async ({ address, currency }) => {
			try {
				return await this.getBalance(address, currency);
			} catch (error) {
				console.error(`Failed to get balance for ${currency} ${address}:`, error);
				return null;
			}
		});

		const results = await Promise.allSettled(balancePromises);
		results.forEach((result) => {
			if (result.status === "fulfilled" && result.value) {
				balances.push(result.value);
			}
		});

		return balances;
	}

	/**
	 * Estimate transaction fee before creating the transaction
	 */
	async estimateTransactionFee(index: number, amount: string, currency: SupportedCoinPaymentsSymbol, feeLevel: "low" | "medium" | "high" = "medium"): Promise<{ fee: string; feeRate: string; fromAddress: string }> {
		try {
			// Input validation
			if (!amount || !currency) {
				throw new Error("Missing required parameters for fee estimation");
			}

			// Validate amount
			const numericAmount = parseFloat(amount);
			if (isNaN(numericAmount) || numericAmount <= 0) {
				throw new Error(`Invalid amount: ${amount}`);
			}

			// Check if coin is supported
			if (!this.coinPayments.isNetworkSupported(currency)) {
				throw new Error(`Currency ${currency} is not supported on ${this.config.network} network`);
			}

			const paymentsHelper = this.coinPayments.forNetwork(currency);

			// Initialize connection if needed
			if (typeof paymentsHelper.init === "function") {
				await paymentsHelper.init();
			}

			const payport = await paymentsHelper.getPayport(index);
			// Create dummy destination address (or use a known address)
			const maxAccountIndex = 0x7fffffff; // 2^31 - 1
			const randomAccount = Math.floor(Math.random() * (maxAccountIndex + 1));
			const dummyToAddress = await paymentsHelper.getPayport(randomAccount);

			// Validate addresses
			const isFromValid = await this.validateAddress(payport.address, currency);
			const isToValid = await this.validateAddress(dummyToAddress.address, currency);

			if (!isFromValid) {
				throw new Error(`Invalid from address: ${payport.address}`);
			}
			if (!isToValid) {
				throw new Error(`Invalid to address: ${dummyToAddress.address}`);
			}

			// Map string fee level to FeeLevel enum
			const feeLevelMap: Record<string, FeeLevel.Low | FeeLevel.Medium | FeeLevel.High> = {
				low: FeeLevel.Low,
				medium: FeeLevel.Medium,
				high: FeeLevel.High,
			};

			// Create a temporary transaction to estimate fees
			const createTxOptions = {
				feeLevel: feeLevelMap[feeLevel] || FeeLevel.Medium,
			};

			// Create the destination payport
			const tempTx = await paymentsHelper.createTransaction(0, dummyToAddress, amount, createTxOptions);

			return {
				fromAddress: payport.address,
				fee: tempTx.fee || "0",
				feeRate: "0", // Fee rate is not always available in the transaction object
			};
		} catch (error) {
			console.error(`Error estimating transaction fee for ${currency}:`, error);
			throw new Error(`Failed to estimate transaction fee: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Create an unsigned transaction
	 */
	async createTransaction(request: TransactionRequest): Promise<BaseUnsignedTransaction> {
		try {
			const { fromIndex, toAddress, amount, symbol, feeRate, extraId } = request;

			// Input validation
			if (fromIndex === undefined || !toAddress || !amount || !symbol) {
				throw new Error("Missing required transaction parameters: fromIndex, toAddress, amount, symbol");
			}

			// Validate amount
			const numericAmount = parseFloat(amount);
			if (isNaN(numericAmount) || numericAmount <= 0) {
				throw new Error(`Invalid amount: ${amount}`);
			}

			// Check if coin is supported
			if (!this.coinPayments.isNetworkSupported(symbol)) {
				throw new Error(`Currency ${symbol} is not supported on ${this.config.network} network`);
			}

			const paymentsHelper = this.coinPayments.forNetwork(symbol);

			// Initialize connection if needed
			if (typeof paymentsHelper.init === "function") {
				await paymentsHelper.init();
			}

			// Get the from address using the fromIndex
			const fromPayport = await paymentsHelper.getPayport(fromIndex);
			const fromAddress = fromPayport.address;

			// Validate addresses
			const isFromValid = this.validateAddress(fromAddress, symbol);
			const isToValid = this.validateAddress(toAddress, symbol);

			if (!isFromValid) {
				throw new Error(`Invalid from address: ${fromAddress}`);
			}
			if (!isToValid) {
				throw new Error(`Invalid to address: ${toAddress}`);
			}

			// Check balance before creating transaction
			const balance = await this.getBalance(fromAddress, symbol);
			const availableBalance = parseFloat(balance.confirmedBalance);

			if (availableBalance < numericAmount) {
				throw new Error(`Insufficient balance. Available: ${availableBalance}, Required: ${numericAmount}`);
			}

			// Prepare transaction options
			const createTxOptions: any = {};

			// Handle fee rate
			if (feeRate !== undefined) {
				if (typeof feeRate === "string") {
					// Fee level (low, medium, high)
					if (["low", "medium", "high"].includes(feeRate)) {
						const feeLevelMap: Record<string, FeeLevel.Low | FeeLevel.Medium | FeeLevel.High> = {
							low: FeeLevel.Low,
							medium: FeeLevel.Medium,
							high: FeeLevel.High,
						};
						createTxOptions.feeLevel = feeLevelMap[feeRate as "low" | "medium" | "high"];
					} else {
						// Treat as specific fee rate string
						createTxOptions.feeRate = feeRate;
					}
				} else if (typeof feeRate === "number") {
					// Specific fee rate
					createTxOptions.feeRate = feeRate.toString();
				}
			} else {
				// Default to medium fee
				createTxOptions.feeLevel = FeeLevel.Medium;
			}

			// Create the destination payport
			let toPayportOrAddress: any = toAddress;

			// For coins that support extraId (like XRP), create a proper payport
			if (extraId) {
				toPayportOrAddress = {
					address: toAddress,
					extraId: extraId,
				};
			}

			// Create unsigned transaction using the correct parameters
			const unsignedTx = await paymentsHelper.createTransaction(fromIndex, toPayportOrAddress, amount, createTxOptions);

			console.info(`Created unsigned transaction for ${symbol}: ${fromAddress} -> ${toAddress}, amount: ${amount}`);

			return unsignedTx;
		} catch (error) {
			console.error(`Error creating transaction for ${request.symbol}:`, error);
			throw new Error(`Failed to create transaction: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Sign a transaction with private key
	 */
	async signTransaction(unsignedTx: BaseUnsignedTransaction, currency: SupportedCoinPaymentsSymbol): Promise<BaseSignedTransaction> {
		try {
			// Input validation
			if (!unsignedTx) {
				throw new Error("Missing unsigned transaction");
			}
			if (!currency) {
				throw new Error("Missing currency");
			}

			// Check if coin is supported
			if (!this.coinPayments.isNetworkSupported(currency)) {
				throw new Error(`Currency ${currency} is not supported on ${this.config.network} network`);
			}

			// Use the same CoinPayments instance that was used to create the transaction
			const paymentsHelper = this.coinPayments.forNetwork(currency);

			// Initialize connection if needed
			if (typeof paymentsHelper.init === "function") {
				await paymentsHelper.init();
			}

			// Sign the transaction
			const signedTx = await paymentsHelper.signTransaction(unsignedTx);

			console.info(`Successfully signed transaction for ${currency}`);

			return signedTx;
		} catch (error) {
			console.error(`Error signing transaction for ${currency}:`, error);
			throw new Error(`Failed to sign transaction: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Broadcast a signed transaction to the network
	 */
	async broadcastTransaction(signedTx: BaseSignedTransaction, currency: SupportedCoinPaymentsSymbol): Promise<BaseBroadcastResult> {
		try {
			// Input validation
			if (!signedTx) {
				throw new Error("Missing signed transaction");
			}
			if (!currency) {
				throw new Error("Missing currency");
			}

			// Check if coin is supported
			if (!this.coinPayments.isNetworkSupported(currency)) {
				throw new Error(`Currency ${currency} is not supported on ${this.config.network} network`);
			}

			const paymentsHelper = this.coinPayments.forNetwork(currency);

			// Initialize connection if needed
			if (typeof paymentsHelper.init === "function") {
				await paymentsHelper.init();
			}

			// Broadcast the transaction
			const broadcastResult = await paymentsHelper.broadcastTransaction(signedTx);

			console.info(`Successfully broadcasted transaction for ${currency}: ${broadcastResult.id}`);

			return broadcastResult;
		} catch (error) {
			console.error(`Error broadcasting transaction for ${currency}:`, error);
			throw new Error(`Failed to broadcast transaction: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Create, sign, and broadcast a transaction in one step
	 */
	async createAndBroadcastTransaction(request: TransactionRequest): Promise<BaseBroadcastResult> {
		try {
			// Step 1: Create unsigned transaction
			const unsignedTx = await this.createTransaction(request);

			// Step 2: Sign the transaction
			const signedTx = await this.signTransaction(unsignedTx, request.symbol);

			// Step 3: Broadcast the signed transaction
			const broadcastResult = await this.broadcastTransaction(signedTx, request.symbol);

			console.info(`Successfully created and broadcasted transaction for ${request.symbol}: ${broadcastResult.id}`);

			return broadcastResult;
		} catch (error) {
			console.error(`Error in create and broadcast transaction for ${request.symbol}:`, error);
			throw new Error(`Failed to create and broadcast transaction: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Get transaction history for an address
	 *
	 * Note: Transaction history availability depends on the coinlib-sdk implementation
	 * for each cryptocurrency. Some coins may have limited or no transaction history
	 * support through the SDK. For production use, consider integrating with
	 * blockchain explorers (Blockchair, Blockchain.info, Etherscan, etc.) for
	 * comprehensive transaction history.
	 */
	async getTransactionHistory(address: string, currency: SupportedCoinPaymentsSymbol, options?: GetTransactionHistoryOptions): Promise<TransactionHistoryResult> {
		try {
			// Input validation
			if (!address) {
				throw new Error("Address is required");
			}
			if (!currency) {
				throw new Error("Currency is required");
			}

			// Validate address format
			const isValidAddress = await this.validateAddress(address, currency);
			if (!isValidAddress) {
				throw new Error(`Invalid address format for ${currency}: ${address}`);
			}

			// Check if coin is supported
			if (!this.coinPayments.isNetworkSupported(currency)) {
				throw new Error(`Currency ${currency} is not supported on ${this.config.network} network`);
			}

			const paymentsHelper = this.coinPayments.forNetwork(currency);

			// Set default options
			const limit = options?.limit || 50;
			const page = options?.page || 1;
			const direction = options?.direction || "all";

			const historyOptions = {
				page,
				limit,
				direction,
			};

			const transactions = await paymentsHelper.getTransactionHistory(address, historyOptions);

			const sortedTransactions = transactions.transactions
				.map((tx: TransactionHistoryItem) => {
					return {
						...tx,
					};
				})
				.sort((a, b) => {
					const timestampA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
					const timestampB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
					return timestampB - timestampA; // Newest first
				});

			const response: TransactionHistoryResult = {
				transactions: sortedTransactions || [],
				page: transactions.page,
				limit: transactions.limit,
				total: transactions.total,
				totalPages: transactions.totalPages,
			};

			console.info(`Retrieved ${sortedTransactions.length} transactions (page ${transactions.page}/${transactions.totalPages}) for ${currency} address ${address}`);
			return response;
		} catch (error) {
			console.error(`Error getting transaction history for ${currency} ${address}:`, error);
			throw new Error(`Failed to get transaction history: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Get details for a specific transaction
	 */
	async getTransactionDetails(txid: string, currency: SupportedCoinPaymentsSymbol): Promise<BaseTransactionInfo & { currency: SupportedCoinPaymentsSymbol }> {
		try {
			const paymentsHelper = this.coinPayments.forNetwork(currency);

			const transaction = await paymentsHelper.getTransactionInfo(txid, {});

			return { ...transaction, currency };
		} catch (error) {
			console.error(`Error getting transaction details for ${currency} ${txid}:`, error);
			throw new Error(`Failed to get transaction details: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Check details for multiple transactions
	 */
	async checkMultipleTransactions(request: TransactionCheckRequest): Promise<BaseTransactionInfo[]> {
		const results: BaseTransactionInfo[] = [];

		const transactionPromises = request.transactions.map(async ({ txid, currency }) => {
			try {
				return await this.getTransactionDetails(txid, currency);
			} catch (error) {
				console.error(`Failed to check transaction ${txid} for ${currency}:`, error);
				return {
					id: txid,
					status: TransactionStatus.Failed,
					isExecuted: false,
					isConfirmed: false,
					confirmations: 0,
					confirmationId: null,
					confirmationTimestamp: null,
					fromAddress: null,
					toAddress: null,
					fromIndex: null,
					toIndex: null,
					amount: null,
					fee: null,
					data: {},
					error: `Failed to check transaction: ${error instanceof Error ? error.message : "Unknown error"}`,
				};
			}
		});

		const transactionResults = await Promise.allSettled(transactionPromises);
		transactionResults.forEach((result) => {
			if (result.status === "fulfilled" && result.value) {
				results.push(result.value as BaseTransactionInfo);
			}
		});

		return results;
	}

	/**
	 * Validate an address for a specific coin
	 */
	validateAddress(address: string, currency: SupportedCoinPaymentsSymbol): boolean {
		try {
			// Check if coin is supported first
			if (!this.coinPayments.isNetworkSupported(currency)) {
				console.warn(`Cannot validate address for unsupported coin: ${currency}`);
				return false;
			}

			const paymentsHelper = this.coinPayments.forNetwork(currency);
			const validation = paymentsHelper.isValidAddress(address);
			return validation;
		} catch (error) {
			console.error(`Error validating address ${address} for ${currency}:`, error);
			throw new Error(`Failed to validate address: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Get coins that are actually supported by the current network configuration
	 */
	isCoinSupported(currency: SupportedCoinPaymentsSymbol): boolean {
		try {
			return this.coinPayments.isNetworkSupported(currency);
		} catch (error) {
			console.warn(`Error checking support for coin ${currency}:`, error);
			return false;
		}
	}

	/**
	 * Get supported coins configuration
	 */
	getSupportedCoins(): SupportedCoinPaymentsSymbol[] {
		// Define the known cryptocurrency symbols from the coinlib-sdk
		const knownCurrencies: SupportedCoinPaymentsSymbol[] = ["BTC", "ETH", "XRP", "XLM", "TRX", "LTC", "BCH", "DOGE"] as SupportedCoinPaymentsSymbol[];

		// Filter to only return currencies that are actually supported by the current network
		return knownCurrencies.filter((currency) => {
			try {
				return this.coinPayments.isNetworkSupported(currency);
			} catch (error) {
				console.warn(`Currency ${currency} not supported on ${this.config.network} network:`, error);
				return false;
			}
		});
	}

	/**
	 * Get coins that are actually supported by the current network configuration
	 */
	getEnabledCoins(): SupportedCoinPaymentsSymbol[] {
		return this.getSupportedCoins();
	}

	/**
	 * Helper method to get coin name from symbol
	 */
	getCoinName(symbol: SupportedCoinPaymentsSymbol): string {
		const coinNames: Record<string, string> = {
			BTC: "Bitcoin",
			ETH: "Ethereum",
			XRP: "Ripple",
			XLM: "Stellar",
			TRX: "Tron",
			LTC: "Litecoin",
			BCH: "Bitcoin Cash",
			DOGE: "Dogecoin",
		};
		return coinNames[symbol] || symbol;
	}

	/**
	 * Helper method to get coin type for derivation path
	 */
	private getCoinTypeFromSymbol(symbol: SupportedCoinPaymentsSymbol): number {
		const coinTypes: Record<string, number> = {
			BTC: 0,
			ETH: 60,
			LTC: 2,
			BCH: 145,
			XRP: 144,
			TRX: 195,
			XLM: 148,
			DOGE: 3,
		};
		return coinTypes[symbol] || 0;
	}
}
