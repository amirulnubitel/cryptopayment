#!/usr/bin/env node

/**
 * Transaction History Tester
 *
 * This script tests the getTransactionHistory functionality for all supported cryptocurrencies
 * Useful for testing address-based transaction history retrieval across different networks
 */

import fs from "fs";
import { CoinPayments } from "../packages/coinlib/index.js";
import { NetworkType } from "../packages/coinlib-common/index.js";
import path from "path";
import { fileURLToPath } from "url";

// Get current directory for proper path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration interface
interface TransactionHistoryTestConfig {
	network: "mainnet" | "testnet";
	addresses: Array<{
		coin: string;
		address: string;
		description?: string;
	}>;
	options: {
		page: number;
		limit: number;
		direction?: "sent" | "received" | "all";
	};
	outputOptions: {
		showDetails: boolean;
		exportToJSON: boolean;
		jsonFileName: string;
	};
}

// Load configuration from transaction-history-config.json
const configPath = path.join(__dirname, "transaction-history-config.json");
let config: TransactionHistoryTestConfig;

try {
	if (fs.existsSync(configPath)) {
		const userConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
		config = userConfig;
		console.log(`📁 Loaded configuration from: transaction-history-config.json`);
	} else {
		// Create default config file with basic structure
		config = {
			network: "testnet",
			addresses: [
				{
					coin: "BTC",
					address: "tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh", // Example testnet BTC address
					description: "Sample Bitcoin testnet address",
				},
			],
			options: {
				page: 1,
				limit: 10,
				direction: "all",
			},
			outputOptions: {
				showDetails: true,
				exportToJSON: true,
				jsonFileName: "transaction-history-results.json",
			},
		};

		fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
		console.log(`📁 Created default configuration file: transaction-history-config.json`);
		console.log(`✏️  Edit transaction-history-config.json to add your test addresses`);
	}
} catch (error) {
	console.error("❌ Error loading configuration:", (error as Error).message);
	console.error("Using minimal default configuration...");
	config = {
		network: "testnet",
		addresses: [],
		options: {
			page: 1,
			limit: 10,
			direction: "all",
		},
		outputOptions: {
			showDetails: true,
			exportToJSON: true,
			jsonFileName: "transaction-history-results.json",
		},
	};
}

interface TransactionHistoryResult {
	coin: string;
	address: string;
	description?: string;
	success: boolean;
	history?: {
		transactions: Array<{
			id: string;
			amount: string;
			fee: string;
			fromAddress: string | null;
			toAddress: string | null;
			timestamp: string | null;
			confirmations: number;
			isConfirmed: boolean;
			status: string;
		}>;
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
	error?: string;
	networkSupported: boolean;
}

async function testTransactionHistory() {
	console.log("📜 Transaction History Tester");
	console.log("═".repeat(60));

	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;
	console.log(`🌍 Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log(`📋 Addresses to test: ${config.addresses.length}`);
	console.log(`📄 Page: ${config.options.page}, Limit: ${config.options.limit}`);
	console.log(`🔄 Direction: ${config.options.direction || "all"}`);
	console.log("");

	// Initialize CoinPayments
	const coinPayments = new CoinPayments({
		network,
		seed: "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about", // Dummy seed for read-only operations
	});

	const results: TransactionHistoryResult[] = [];

	// Process each address
	for (const addressConfig of config.addresses) {
		console.log(`${getCoinEmoji(addressConfig.coin)} Testing ${addressConfig.coin} Transaction History...`);
		console.log(`   Address: ${addressConfig.address}`);
		if (addressConfig.description) {
			console.log(`   Description: ${addressConfig.description}`);
		}

		const result: TransactionHistoryResult = {
			coin: addressConfig.coin,
			address: addressConfig.address,
			description: addressConfig.description,
			success: false,
			networkSupported: false,
		};

		try {
			// Check if network is supported
			if (!coinPayments.isNetworkSupported(addressConfig.coin)) {
				result.networkSupported = false;
				result.error = `Coin ${addressConfig.coin} not supported`;
				console.log(`   ❌ ${addressConfig.coin} not supported by coinlib`);
			} else {
				result.networkSupported = true;
				const payments = coinPayments.forNetwork(addressConfig.coin);

				// Initialize connection if needed
				if (typeof payments.init === "function") {
					console.log(`   🔌 Initializing connection...`);
					await payments.init();
				}

				try {
					console.log(`   📜 Fetching transaction history...`);

					// Get transaction history
					const history = await payments.getTransactionHistory(addressConfig.address, config.options);
					result.success = true;
					result.history = {
						transactions: history.transactions.map((tx) => ({
							id: tx.id,
							amount: tx.amount,
							fee: tx.fee,
							fromAddress: tx.fromAddress,
							toAddress: tx.toAddress,
							timestamp: tx.timestamp?.toISOString() || null,
							confirmations: tx.confirmations,
							isConfirmed: tx.isConfirmed,
							status: tx.status,
						})),
						page: history.page,
						limit: history.limit,
						total: history.total,
						totalPages: history.totalPages,
					};

					// Display information
					console.log(`   ✅ Transaction history retrieved!`);
					console.log(`   📊 Total transactions: ${history.total}`);
					console.log(`   📄 Page ${history.page} of ${history.totalPages}`);
					console.log(`   📝 Showing ${history.transactions.length} transactions`);

					if (config.outputOptions.showDetails && history.transactions.length > 0) {
						console.log(`   💰 Recent transactions:`);
						history.transactions.slice(0, 3).forEach((tx, idx) => {
							console.log(`     ${idx + 1}. ${tx.id.substring(0, 12)}... - ${tx.amount} ${addressConfig.coin} (${tx.status})`);
						});
					}
				} catch (txError) {
					console.log("txError", txError);
					result.success = false;
					result.error = txError instanceof Error ? txError.message : "Unknown transaction history error";
					console.log(`   ❌ Transaction history error: ${result.error}`);
				}
			}
		} catch (err) {
			console.log("errr 1 ", err);
			result.success = false;
			result.error = err instanceof Error ? err.message : "Unknown error";
			console.log(`   ❌ General error: ${result.error}`);
		}

		results.push(result);
		console.log("");
	}

	// Generate summary
	console.log("📊 SUMMARY");
	console.log("═".repeat(40));

	const totalAddresses = results.length;
	const successfulTests = results.filter((r) => r.success).length;
	const totalTransactions = results.reduce((sum, r) => sum + (r.history?.total || 0), 0);
	const supportedCoins = new Set(results.filter((r) => r.networkSupported).map((r) => r.coin));
	const unsupportedCoins = new Set(results.filter((r) => !r.networkSupported).map((r) => r.coin));

	console.log(`📈 Total addresses tested: ${totalAddresses}`);
	console.log(`✅ Successful tests: ${successfulTests}/${totalAddresses}`);
	console.log(`📜 Total transactions found: ${totalTransactions}`);

	if (supportedCoins.size > 0) {
		console.log(`💚 Supported coins: ${Array.from(supportedCoins).join(", ")}`);
	}

	if (unsupportedCoins.size > 0) {
		console.log(`❌ Unsupported coins: ${Array.from(unsupportedCoins).join(", ")}`);
	}

	// Cleanup connections
	console.log("");
	console.log("🔌 Cleaning up connections...");
	for (const coinSymbol of Array.from(supportedCoins)) {
		try {
			const payments = coinPayments.forNetwork(coinSymbol as any);
			if (typeof payments.destroy === "function") {
				await payments.destroy();
			}
		} catch (cleanupErr) {
			// Ignore cleanup errors
		}
	}

	// Export results if enabled
	if (config.outputOptions.exportToJSON && results.length > 0) {
		const exportData = {
			generatedAt: new Date().toISOString(),
			network: config.network,
			totalAddresses,
			successfulTests,
			totalTransactions,
			supportedCoins: Array.from(supportedCoins),
			unsupportedCoins: Array.from(unsupportedCoins),
			testResults: results,
			configuration: config,
			warning: "📜 TRANSACTION HISTORY DATA: This file contains transaction history test results",
		};

		const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
		const baseFileName = config.outputOptions.jsonFileName || "transaction-history-results.json";
		const filename = baseFileName.replace(".json", `-${timestamp}.json`);
		const filepath = path.join(__dirname, filename);

		fs.writeFileSync(
			filepath,
			JSON.stringify(
				exportData,
				(key, value) => {
					// Convert BigInt values to strings for JSON serialization
					return typeof value === "bigint" ? value.toString() : value;
				},
				2
			)
		);
		console.log("");
		console.log(`💾 Results exported to: ${filename}`);
		console.log(`📂 Full path: ${filepath}`);
	}

	console.log("");
	console.log("✅ Transaction history test completed!");

	return results;
}

function getCoinEmoji(symbol: string): string {
	const emojis: { [key: string]: string } = {
		BTC: "₿",
		ETH: "🔷",
		XRP: "💧",
		XLM: "⭐",
		TRX: "🔺",
		LTC: "🥈",
		BCH: "💚",
		DOGE: "🐕",
	};
	return emojis[symbol] || "🪙";
}

// Show help
function showHelp() {
	console.log("🔧 Transaction History Tester Usage:");
	console.log("");
	console.log("  npm run tx:history                     - Test transaction history for configured addresses");
	console.log("  node transaction-history-tester.js     - Test transaction history for configured addresses");
	console.log("  node transaction-history-tester.js --help - Show this help");
	console.log("");
	console.log("Configuration:");
	console.log("  Edit transaction-history-config.json to customize:");
	console.log("    - Network (mainnet/testnet)");
	console.log("    - List of addresses to test");
	console.log("    - Pagination options");
	console.log("    - Output options");
	console.log("");
	console.log("Example transaction-history-config.json:");
	console.log(`{
  "network": "testnet",
  "addresses": [
    {
      "coin": "BTC",
      "address": "your-bitcoin-address-here",
      "description": "My Bitcoin address"
    }
  ],
  "options": {
    "page": 1,
    "limit": 10,
    "direction": "all"
  },
  "outputOptions": {
    "showDetails": true,
    "exportToJSON": true,
    "jsonFileName": "transaction-history-results.json"
  }
}`);
	console.log("");
	console.log("Features:");
	console.log("  ✅ Multi-coin transaction history testing");
	console.log("  ✅ Pagination support");
	console.log("  ✅ Direction filtering (sent/received/all)");
	console.log("  ✅ Transaction details and summaries");
	console.log("  ✅ Export results to JSON");
	console.log("");
	console.log("Supported Coins: BTC, ETH, XRP, XLM, TRX, LTC, BCH, DOGE");
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
	const args = process.argv.slice(2);

	if (args.includes("--help") || args.includes("-h")) {
		showHelp();
	} else {
		testTransactionHistory().catch((error) => {
			console.error("❌ Error:", (error as Error).message);
			console.error("Stack:", error.stack);
			process.exit(1);
		});
	}
}

export { testTransactionHistory };
