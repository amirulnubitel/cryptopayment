#!/usr/bin/env node

/**
 * Transaction Information Checker
 *
 * This script checks transaction information (txid) for all supported cryptocurrencies
 * Useful for testing transaction status, confirmations, and details across different networks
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
interface TransactionCheckConfig {
	network: "mainnet" | "testnet";
	transactions: Array<{
		coin: string;
		txid: string;
		description?: string;
	}>;
	outputOptions: {
		showDetails: boolean;
		showRawData: boolean;
		exportToJSON: boolean;
		jsonFileName: string;
	};
}

// Load configuration from transaction-config.json
const configPath = path.join(__dirname, "transaction-config.json");
let config: TransactionCheckConfig;

try {
	if (fs.existsSync(configPath)) {
		const userConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
		config = userConfig;
		console.log(`📁 Loaded configuration from: transaction-config.json`);
	} else {
		// Create default config file with basic structure
		config = {
			network: "testnet",
			transactions: [
				{
					coin: "BTC",
					txid: "8ac60eb9575db5b2d987e29f301b5b819ea83a5c6579d282d189cc04b8e151ef", // Example testnet BTC tx
					description: "Sample Bitcoin testnet transaction",
				},
				{
					coin: "ETH",
					txid: "0x742d35cc6442b4e1fb5e5e52e2b8eec51b4912a8ad8be1a6e8bb8f0e3c4e09ab", // Example testnet ETH tx
					description: "Sample Ethereum testnet transaction",
				},
				{
					coin: "XRP",
					txid: "3389E9F74E09ACEF0ADD54F91FCA4C2C8EB9C4CB0A00E8EE6C59B8D6CB7E8E5A", // Example XRP tx
					description: "Sample Ripple transaction",
				},
			],
			outputOptions: {
				showDetails: true,
				showRawData: false,
				exportToJSON: true,
				jsonFileName: "transaction-check-results.json",
			},
		};

		fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
		console.log(`📁 Created default configuration file: transaction-config.json`);
		console.log(`✏️  Edit transaction-config.json to add your transaction IDs`);
	}
} catch (error) {
	console.error("❌ Error loading configuration:", (error as Error).message);
	console.error("Using minimal default configuration...");
	config = {
		network: "testnet",
		transactions: [],
		outputOptions: {
			showDetails: true,
			showRawData: false,
			exportToJSON: true,
			jsonFileName: "transaction-check-results.json",
		},
	};
}

interface TransactionResult {
	coin: string;
	txid: string;
	description?: string;
	success: boolean;
	info?: {
		id: string;
		amount: string;
		fee: string;
		isExecuted: boolean;
		isConfirmed: boolean;
		confirmations: number;
		confirmationId?: string;
		confirmationTimestamp?: string;
		currentBlockNumber?: string | number;
		confirmationNumber?: string | number;
		fromAddress?: string;
		toAddress?: string;
		data?: any;
	};
	error?: string;
	networkSupported: boolean;
}

async function checkTransactions() {
	console.log("🔍 Transaction Information Checker");
	console.log("═".repeat(60));

	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;
	console.log(`🌍 Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log(`📋 Transactions to check: ${config.transactions.length}`);
	console.log("");

	// Initialize CoinPayments
	const coinPayments = new CoinPayments({
		network,
		seed: "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about", // Dummy seed for read-only operations
	});

	const results: TransactionResult[] = [];

	// Process each transaction
	for (const txConfig of config.transactions) {
		console.log(`${getCoinEmoji(txConfig.coin)} Checking ${txConfig.coin} Transaction...`);
		console.log(`   TXID: ${txConfig.txid}`);
		if (txConfig.description) {
			console.log(`   Description: ${txConfig.description}`);
		}

		const result: TransactionResult = {
			coin: txConfig.coin,
			txid: txConfig.txid,
			description: txConfig.description,
			success: false,
			networkSupported: false,
		};

		try {
			// Check if network is supported
			if (!coinPayments.isNetworkSupported(txConfig.coin)) {
				result.networkSupported = false;
				result.error = `Coin ${txConfig.coin} not supported`;
				console.log(`   ❌ ${txConfig.coin} not supported by coinlib`);
			} else {
				result.networkSupported = true;
				const payments = coinPayments.forNetwork(txConfig.coin);

				// Initialize connection if needed
				if (typeof payments.init === "function") {
					console.log(`   🔌 Initializing connection...`);
					await payments.init();
					// Give a small delay to ensure connection is fully established
					// await new Promise((resolve) => setTimeout(resolve, 3000));
				}

				try {
					console.log(`   🔍 Fetching transaction information...`);

					// Get transaction info
					const txInfo = await payments.getTransactionInfo(txConfig.txid, {});
					result.success = true;
					// Extract relevant information with BigInt handling
					result.info = {
						id: txInfo.id,
						amount: txInfo.amount,
						fee: txInfo.fee,
						isExecuted: txInfo.isExecuted,
						isConfirmed: txInfo.isConfirmed,
						confirmations: typeof txInfo.confirmations === "bigint" ? Number(txInfo.confirmations) : txInfo.confirmations,
						confirmationId: txInfo.confirmationId || undefined,
						confirmationTimestamp: txInfo.confirmationTimestamp?.toISOString() || undefined,
						currentBlockNumber: typeof txInfo.currentBlockNumber === "bigint" ? Number(txInfo.currentBlockNumber) : txInfo.currentBlockNumber,
						confirmationNumber: typeof txInfo.confirmationNumber === "bigint" ? Number(txInfo.confirmationNumber) : txInfo.confirmationNumber,
						fromAddress: txInfo.fromAddress ?? undefined,
						toAddress: txInfo.toAddress ?? undefined,
						data: config.outputOptions.showRawData ? txInfo.data : undefined,
					};

					// Display information
					console.log(`   ✅ Transaction found!`);
					console.log(`   💰 Amount: ${txInfo.amount} ${txConfig.coin}`);
					console.log(`   💸 Fee: ${txInfo.fee} ${txConfig.coin}`);
					console.log(`   📊 Status: ${txInfo.isConfirmed ? "✅ Confirmed" : "⏳ Unconfirmed"}`);
					console.log(`   🔢 Confirmations: ${txInfo.confirmations}`);

					if (txInfo.isConfirmed && txInfo.confirmationTimestamp) {
						console.log(`   📅 Confirmed: ${txInfo.confirmationTimestamp.toISOString()}`);
					}

					if (txInfo.fromAddress) {
						console.log(`   📤 From: ${txInfo.fromAddress}`);
					}

					if (txInfo.toAddress) {
						console.log(`   📥 To: ${txInfo.toAddress}`);
					}

					if (config.outputOptions.showDetails) {
						console.log(`   🏗️  Executed: ${txInfo.isExecuted ? "Yes" : "No"}`);
						console.log(`   🆔 Confirmation ID: ${txInfo.confirmationId || "N/A"}`);
						console.log(`   #️⃣  Current Block: ${txInfo.currentBlockNumber}`);
						if (txInfo.confirmationNumber) {
							console.log(`   #️⃣  Confirmation Block: ${txInfo.confirmationNumber}`);
						}
					}
				} catch (txError) {
					console.log("txError", txError);
					result.success = false;
					result.error = txError instanceof Error ? txError.message : "Unknown transaction error";
					console.log(`   ❌ Transaction error: ${result.error}`);
				}
			}
		} catch (err) {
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

	const totalTransactions = results.length;
	const successfulChecks = results.filter((r) => r.success).length;
	const confirmedTransactions = results.filter((r) => r.info?.isConfirmed).length;
	const supportedCoins = new Set(results.filter((r) => r.networkSupported).map((r) => r.coin));
	const unsupportedCoins = new Set(results.filter((r) => !r.networkSupported).map((r) => r.coin));

	console.log(`📈 Total transactions checked: ${totalTransactions}`);
	console.log(`✅ Successful checks: ${successfulChecks}/${totalTransactions}`);
	console.log(`🔒 Confirmed transactions: ${confirmedTransactions}/${successfulChecks}`);

	if (supportedCoins.size > 0) {
		console.log(`💚 Supported coins: ${Array.from(supportedCoins).join(", ")}`);
	}

	if (unsupportedCoins.size > 0) {
		console.log(`❌ Unsupported coins: ${Array.from(unsupportedCoins).join(", ")}`);
	}

	// Show transaction status breakdown
	if (successfulChecks > 0) {
		console.log("");
		console.log("🔍 TRANSACTION STATUS BREAKDOWN");
		console.log("═".repeat(40));

		results.forEach((result) => {
			if (result.success && result.info) {
				const status = result.info.isConfirmed ? `✅ Confirmed (${result.info.confirmations} confirmations)` : `⏳ Pending (${result.info.confirmations} confirmations)`;
				console.log(`${getCoinEmoji(result.coin)} ${result.coin}: ${status}`);
			}
		});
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
			totalTransactions,
			successfulChecks,
			confirmedTransactions,
			supportedCoins: Array.from(supportedCoins),
			unsupportedCoins: Array.from(unsupportedCoins),
			transactions: results,
			configuration: config,
			warning: "📊 TRANSACTION DATA: This file contains transaction information",
		};

		const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
		const baseFileName = config.outputOptions.jsonFileName || "transaction-check-results.json";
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
	console.log("✅ Transaction check completed!");

	return results;
}

function getCoinEmoji(symbol: string): string {
	const emojis: { [key: string]: string } = {
		BTC: "₿",
		ETH: "🔷",
		XRP: "💧",
		XLM: "⭐",
		TRX: "🔴",
		LTC: "🥈",
		BCH: "💚",
		DOGE: "🐕",
	};
	return emojis[symbol] || "💰";
}

// Show help
function showHelp() {
	console.log("🔧 Transaction Information Checker Usage:");
	console.log("");
	console.log("  npm run tx:check                     - Check configured transactions");
	console.log("  node transaction-checker.js          - Check configured transactions");
	console.log("  node transaction-checker.js --help   - Show this help");
	console.log("");
	console.log("Configuration:");
	console.log("  Edit transaction-config.json to customize:");
	console.log("    - Network (mainnet/testnet)");
	console.log("    - List of transactions to check");
	console.log("    - Output options");
	console.log("");
	console.log("Example transaction-config.json:");
	console.log(`{
  "network": "testnet",
  "transactions": [
    {
      "coin": "BTC",
      "txid": "your-bitcoin-transaction-id-here",
      "description": "My Bitcoin transaction"
    },
    {
      "coin": "ETH", 
      "txid": "your-ethereum-transaction-id-here",
      "description": "My Ethereum transaction"
    }
  ],
  "outputOptions": {
    "showDetails": true,
    "showRawData": false,
    "exportToJSON": true,
    "jsonFileName": "transaction-results.json"
  }
}`);
	console.log("");
	console.log("Features:");
	console.log("  ✅ Multi-coin transaction checking");
	console.log("  ✅ Confirmation status and count");
	console.log("  ✅ Transaction amounts and fees");
	console.log("  ✅ From/To addresses (when available)");
	console.log("  ✅ Block and timestamp information");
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
		checkTransactions().catch((error) => {
			console.error("❌ Error:", error.message);
			console.error("Stack:", error.stack);
			process.exit(1);
		});
	}
}

export { checkTransactions };
