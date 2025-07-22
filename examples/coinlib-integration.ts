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

import { CoinPayments, SupportedCoinPaymentsSymbol } from "../packages/coinlib/index.js";
import { NetworkType } from "../packages/coinlib-common/index.js";

export interface IntegrationConfig {
	network: NetworkType;
	mnemonic?: string;
	enabledCoins: SupportedCoinPaymentsSymbol[];
	customConfigs?: {
		[coin: string]: any;
	};
}

export class CoinlibIntegration {
	private coinPayments: CoinPayments;
	private config: IntegrationConfig;

	constructor(config: IntegrationConfig) {
		this.config = config;
		this.coinPayments = this.initializeCoinPayments();
	}

	/**
	 * Initialize the main CoinPayments instance with support for multiple cryptocurrencies
	 */
	private initializeCoinPayments(): CoinPayments {
		const coinPaymentsConfig: any = {
			network: this.config.network,
			logger: console,
		};

		// Add mnemonic if provided
		if (this.config.mnemonic) {
			coinPaymentsConfig.seed = this.config.mnemonic;
		}

		// Add custom configurations for specific coins
		if (this.config.customConfigs) {
			Object.assign(coinPaymentsConfig, this.config.customConfigs);
		}

		return new CoinPayments(coinPaymentsConfig);
	}

	/**
	 * Get supported cryptocurrencies
	 */
	getSupportedCoins(): SupportedCoinPaymentsSymbol[] {
		return ["BTC", "ETH", "XRP", "XLM", "TRX", "LTC", "BCH", "DOGE"];
	}

	/**
	 * Check if a specific coin is supported
	 */
	isCoinSupported(coinSymbol: string): coinSymbol is SupportedCoinPaymentsSymbol {
		return this.coinPayments.isNetworkSupported(coinSymbol as SupportedCoinPaymentsSymbol);
	}

	/**
	 * Create a wallet for a specific cryptocurrency
	 */
	async createWallet(
		coinSymbol: SupportedCoinPaymentsSymbol,
		index: number = 0
	): Promise<{
		address: string;
		extraId?: string;
		publicKey?: string;
		coinSymbol: string;
		index: number;
	}> {
		try {
			if (!this.isCoinSupported(coinSymbol)) {
				throw new Error(`Coin ${coinSymbol} is not supported`);
			}

			const payments = this.coinPayments.forNetwork(coinSymbol);
			const payport = await payments.getPayport(index);

			console.log(`🔑 Created ${coinSymbol} wallet:`);
			console.log(`   Address: ${payport.address}`);
			if (payport.extraId) {
				console.log(`   Extra ID: ${payport.extraId}`);
			}

			return {
				address: payport.address,
				extraId: payport.extraId || undefined,
				coinSymbol: coinSymbol.toUpperCase(),
				index,
			};
		} catch (error) {
			console.error(`❌ Failed to create ${coinSymbol} wallet:`, error);
			throw error;
		}
	}

	/**
	 * Get balance for a specific wallet
	 */
	async getBalance(
		coinSymbol: SupportedCoinPaymentsSymbol,
		addressOrIndex: string | number
	): Promise<{
		confirmedBalance: string;
		unconfirmedBalance: string;
		spendableBalance: string;
		sweepable: boolean;
		requiresActivation: boolean;
		coinSymbol: string;
	}> {
		try {
			const payments = this.coinPayments.forNetwork(coinSymbol);

			let payport;
			if (typeof addressOrIndex === "number") {
				payport = await payments.getPayport(addressOrIndex);
			} else {
				payport = { address: addressOrIndex };
			}

			const balance = await payments.getBalance(payport);

			console.log(`💰 ${coinSymbol} Balance:`);
			console.log(`   Confirmed: ${balance.confirmedBalance}`);
			console.log(`   Unconfirmed: ${balance.unconfirmedBalance}`);
			console.log(`   Spendable: ${balance.spendableBalance}`);

			return {
				confirmedBalance: balance.confirmedBalance,
				unconfirmedBalance: balance.unconfirmedBalance,
				spendableBalance: balance.spendableBalance,
				sweepable: balance.sweepable,
				requiresActivation: balance.requiresActivation || false,
				coinSymbol: coinSymbol.toUpperCase(),
			};
		} catch (error) {
			console.error(`❌ Failed to get ${coinSymbol} balance:`, error);
			throw error;
		}
	}

	/**
	 * Create and sign a transaction (but don't broadcast it)
	 */
	async createTransaction(
		coinSymbol: SupportedCoinPaymentsSymbol,
		fromIndex: number,
		toAddress: string,
		amount: string,
		options: {
			feeLevel?: "low" | "medium" | "high";
			tagId?: string; // For XRP, XLM
		} = {}
	) {
		try {
			const payments = this.coinPayments.forNetwork(coinSymbol);

			// Handle special cases for coins that need extra ID (XRP, XLM)
			let destinationPayport: any = toAddress;
			if (options.tagId && (coinSymbol.toUpperCase() === "XRP" || coinSymbol.toUpperCase() === "XLM")) {
				destinationPayport = {
					address: toAddress,
					extraId: options.tagId,
				};
				console.log(`🏷️  Using ${coinSymbol === "XRP" ? "destination tag" : "memo"}: ${options.tagId}`);
			}

			const createOptions: any = {};
			if (options.feeLevel) {
				createOptions.feeLevel = options.feeLevel;
			}

			console.log(`🔧 Creating ${coinSymbol} transaction...`);
			console.log(`   From Index: ${fromIndex}`);
			console.log(`   To: ${toAddress}`);
			console.log(`   Amount: ${amount} ${coinSymbol}`);

			// Create unsigned transaction
			const unsignedTx = await payments.createTransaction(fromIndex, destinationPayport, amount, createOptions);

			// Sign the transaction
			const signedTx = await payments.signTransaction(unsignedTx);

			console.log(`✅ Transaction created and signed successfully`);
			console.log(`   Transaction ID: ${signedTx.id || "Generated"}`);
			console.log(`   Fee: ${signedTx.fee} ${coinSymbol}`);

			return {
				signedTransaction: signedTx,
				unsignedTransaction: unsignedTx,
				coinSymbol: coinSymbol.toUpperCase(),
			};
		} catch (error) {
			console.error(`❌ Failed to create ${coinSymbol} transaction:`, error);
			throw error;
		}
	}

	/**
	 * Broadcast a signed transaction to the network
	 */
	async broadcastTransaction(
		coinSymbol: SupportedCoinPaymentsSymbol,
		signedTransaction: any
	): Promise<{
		txId: string;
		rebroadcast?: boolean;
		coinSymbol: string;
	}> {
		try {
			const payments = this.coinPayments.forNetwork(coinSymbol);

			console.log(`📡 Broadcasting ${coinSymbol} transaction...`);
			const result = await payments.broadcastTransaction(signedTransaction);

			console.log(`🎉 Transaction broadcasted successfully!`);
			console.log(`   Transaction ID: ${result.id}`);

			return {
				txId: result.id,
				rebroadcast: (result as any).rebroadcast || false,
				coinSymbol: coinSymbol.toUpperCase(),
			};
		} catch (error) {
			console.error(`❌ Failed to broadcast ${coinSymbol} transaction:`, error);
			throw error;
		}
	}

	/**
	 * Complete transaction flow: create, sign, and broadcast
	 */
	async sendTransaction(
		coinSymbol: SupportedCoinPaymentsSymbol,
		fromIndex: number,
		toAddress: string,
		amount: string,
		options: {
			feeLevel?: "low" | "medium" | "high";
			tagId?: string;
			dryRun?: boolean; // If true, don't broadcast
		} = {}
	) {
		try {
			// Create and sign transaction
			const { signedTransaction } = await this.createTransaction(coinSymbol, fromIndex, toAddress, amount, options);

			if (options.dryRun) {
				console.log(`🛡️  DRY RUN: Transaction created and signed but not broadcasted`);
				return {
					txId: signedTransaction.id,
					status: "signed",
					dryRun: true,
					coinSymbol: coinSymbol.toUpperCase(),
				};
			}

			// Broadcast transaction
			const { txId } = await this.broadcastTransaction(coinSymbol, signedTransaction);

			return {
				txId,
				status: "broadcasted",
				dryRun: false,
				coinSymbol: coinSymbol.toUpperCase(),
			};
		} catch (error) {
			console.error(`❌ Failed to send ${coinSymbol} transaction:`, error);
			throw error;
		}
	}

	/**
	 * Get transaction information
	 */
	async getTransactionInfo(coinSymbol: SupportedCoinPaymentsSymbol, txId: string) {
		try {
			const payments = this.coinPayments.forNetwork(coinSymbol);
			const txInfo = await payments.getTransactionInfo(txId, {});

			console.log(`📋 ${coinSymbol} Transaction Info:`);
			console.log(`   ID: ${txInfo.id}`);
			console.log(`   Status: ${txInfo.status}`);
			console.log(`   Amount: ${txInfo.amount} ${coinSymbol}`);
			console.log(`   Fee: ${txInfo.fee} ${coinSymbol}`);
			console.log(`   From: ${txInfo.fromAddress}`);
			console.log(`   To: ${txInfo.toAddress}`);
			if (txInfo.confirmations !== undefined) {
				console.log(`   Confirmations: ${txInfo.confirmations}`);
			}

			return txInfo;
		} catch (error) {
			console.error(`❌ Failed to get ${coinSymbol} transaction info:`, error);
			throw error;
		}
	}

	/**
	 * Utility method to create a multi-currency wallet setup
	 */
	async createMultiCurrencyWallet(walletIndex: number = 0) {
		const results: any = {};
		const supportedCoins = this.getSupportedCoins().filter((coin) => this.config.enabledCoins.includes(coin));

		console.log(`🏦 Creating multi-currency wallet (index: ${walletIndex})`);
		console.log(`📋 Enabled coins: ${supportedCoins.join(", ")}`);

		for (const coinSymbol of supportedCoins) {
			try {
				if (this.isCoinSupported(coinSymbol)) {
					const wallet = await this.createWallet(coinSymbol, walletIndex);
					results[coinSymbol] = wallet;
				} else {
					console.log(`⚠️  ${coinSymbol} not supported, skipping...`);
				}
			} catch (error) {
				console.error(`❌ Failed to create ${coinSymbol} wallet:`, error);
				results[coinSymbol] = { error: (error as Error).message };
			}
		}

		return results;
	}

	/**
	 * Get balances for all enabled currencies
	 */
	async getMultiCurrencyBalances(walletIndex: number = 0) {
		const results: any = {};
		const supportedCoins = this.getSupportedCoins().filter((coin) => this.config.enabledCoins.includes(coin) && this.isCoinSupported(coin));

		console.log(`💰 Getting balances for all currencies (index: ${walletIndex})`);

		for (const coinSymbol of supportedCoins) {
			try {
				const balance = await this.getBalance(coinSymbol, walletIndex);
				results[coinSymbol] = balance;
			} catch (error) {
				console.error(`❌ Failed to get ${coinSymbol} balance:`, error);
				results[coinSymbol] = { error: (error as Error).message };
			}
		}

		return results;
	}
}

/**
 * Example usage and demonstration
 */
export async function demonstrateCoinlibIntegration() {
	console.log("🚀 Coinlib Integration Demonstration");
	console.log("═".repeat(60));

	// Test mnemonic (NEVER use this in production!)
	const testMnemonic = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

	const integrationConfig: IntegrationConfig = {
		network: NetworkType.Testnet, // Use testnet for safety
		mnemonic: testMnemonic,
		enabledCoins: ["BTC", "ETH", "XRP", "XLM"], // Add the coins you want to test
		customConfigs: {
			// Add any custom configurations per coin if needed
		},
	};

	try {
		const integration = new CoinlibIntegration(integrationConfig);

		console.log("\n1. 🏦 Creating multi-currency wallets...");
		const wallets = await integration.createMultiCurrencyWallet(0);

		console.log("\n2. 💰 Getting balances...");
		const balances = await integration.getMultiCurrencyBalances(0);

		console.log("\n3. 🔧 Example transaction creation (DRY RUN)...");
		// Example XRP transaction with destination tag
		if (integration.isCoinSupported("XRP")) {
			await integration.sendTransaction(
				"XRP",
				0,
				"rDNvpLtHFMRzZ8sLT3thCT3JzWnW9Qgdph", // Test address
				"0.1",
				{
					feeLevel: "medium",
					tagId: "123456789",
					dryRun: true, // Don't actually broadcast
				}
			);
		}

		console.log("\n✅ Integration demonstration completed successfully!");

		return {
			wallets,
			balances,
			supportedCoins: integration.getSupportedCoins(),
		};
	} catch (error) {
		console.error("❌ Integration demonstration failed:", error);
		throw error;
	}
}

// Run demonstration if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
	demonstrateCoinlibIntegration()
		.then(() => {
			console.log("\n🎉 Demonstration completed!");
			process.exit(0);
		})
		.catch((error) => {
			console.error("\n💥 Demonstration failed:", error);
			process.exit(1);
		});
}
