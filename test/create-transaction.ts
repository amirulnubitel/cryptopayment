#!/usr/bin/env node

/**
 * Create Transaction Tester
 *
 * This script tests the createTransaction functionality for all supported cryptocurrencies
 * using the configuration from transaction-history-config.json
 */

import fs from "fs";
import { CoinPayments } from "../packages/coinlib/index.js";
import { NetworkType, FeeLevel } from "../packages/coinlib-common/index.js";
import path from "path";
import { fileURLToPath } from "url";

// Get current directory for proper path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration interface (reuse structure from transaction-history-config.json)
interface CreateTransactionTestConfig {
	network: "mainnet" | "testnet";
	addresses: Array<{
		coin: string;
		address: string;
		description?: string;
	}>;
	testTransactions: Array<{
		coin: string;
		fromIndex: number;
		toAddress: string;
		amount: string;
		description?: string;
		feeLevel?: "low" | "medium" | "high";
	}>;
	outputOptions: {
		showDetails: boolean;
		exportToJSON: boolean;
		jsonFileName: string;
	};
}

// Load configuration from transaction-history-config.json and extend it with test data
const configPath = path.join(__dirname, "transaction-history-config.json");
let config: CreateTransactionTestConfig;

try {
	if (fs.existsSync(configPath)) {
		const baseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));

		// Create test transactions based on the addresses in the config
		const testTransactions = baseConfig.addresses.map((addr: any, index: number) => ({
			coin: addr.coin,
			fromIndex: 0, // Use index 0 for all tests
			toAddress: addr.address, // Use the same address as destination for testing
			amount: getTestAmount(addr.coin),
			description: `Test ${addr.coin} transaction to ${addr.description || addr.address}`,
			feeLevel: index % 3 === 0 ? "low" : index % 3 === 1 ? "medium" : "high",
		}));

		config = {
			network: baseConfig.network,
			addresses: baseConfig.addresses,
			testTransactions,
			outputOptions: baseConfig.outputOptions || {
				showDetails: true,
				exportToJSON: true,
				jsonFileName: "create-transaction-results.json",
			},
		};
		console.log(`📁 Loaded configuration from: transaction-history-config.json`);
	} else {
		throw new Error("Configuration file not found");
	}
} catch (error) {
	console.error("❌ Error reading configuration file:", error);
	console.error("Make sure transaction-history-config.json exists in the same directory as this script");
	process.exit(1);
}

// Helper function to get appropriate test amounts for each coin
function getTestAmount(coin: string): string {
	const amounts: { [key: string]: string } = {
		BTC: "0.001", // 0.001 BTC
		ETH: "0.01", // 0.01 ETH
		XRP: "10", // 10 XRP
		XLM: "1", // 1 XLM
		TRX: "100", // 100 TRX
		LTC: "0.01", // 0.01 LTC
		BCH: "0.001", // 0.001 BCH
		DOGE: "10", // 10 DOGE
	};
	return amounts[coin] || "0.001";
}

// Helper function to get coin emoji for display
function getCoinEmoji(coin: string): string {
	const emojis: { [key: string]: string } = {
		BTC: "₿",
		ETH: "⟠",
		XRP: "⚡",
		XLM: "🚀",
		TRX: "🔗",
		LTC: "Ł",
		BCH: "💰",
		DOGE: "🐕",
	};
	return emojis[coin] || "🪙";
}

// Result interface
interface CreateTransactionResult {
	coin: string;
	fromIndex: number;
	toAddress: string;
	amount: string;
	feeLevel?: string;
	description?: string;
	success: boolean;
	networkSupported: boolean;
	unsignedTransaction?: any;
	error?: string;
	estimatedFee?: string;
	transactionId?: string;
	warning?: string;
}

// Main test function
async function testCreateTransaction() {
	console.log("🔧 Create Transaction Tester");
	console.log("═".repeat(60));

	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;
	console.log(`🌍 Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log(`📋 Transactions to create: ${config.testTransactions.length}`);
	console.log("");

	// Display warning for mainnet
	if (network === NetworkType.Mainnet) {
		console.log("⚠️  WARNING: You are testing on MAINNET!");
		console.log("⚠️  These are TEST transactions - ensure you have proper test setup!");
		console.log("⚠️  Consider using testnet instead for safe testing.");
		console.log("");
	}

	// Initialize CoinPayments with a test mnemonic
	// Note: In production, you should use proper seed management
	const testMnemonic = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
	const coinPayments = new CoinPayments({
		network,
		seed: testMnemonic,
	});

	const results: CreateTransactionResult[] = [];
	const supportedCoins = new Set<string>();
	const unsupportedCoins = new Set<string>();
	let successfulCreations = 0;

	// Process each test transaction
	for (const txTest of config.testTransactions) {
		console.log(`${getCoinEmoji(txTest.coin)} Creating ${txTest.coin} Transaction...`);
		console.log(`   From Index: ${txTest.fromIndex}`);
		console.log(`   To Address: ${txTest.toAddress}`);
		console.log(`   Amount: ${txTest.amount} ${txTest.coin}`);
		console.log(`   Fee Level: ${txTest.feeLevel || "medium"}`);
		if (txTest.description) {
			console.log(`   Description: ${txTest.description}`);
		}

		const result: CreateTransactionResult = {
			coin: txTest.coin,
			fromIndex: txTest.fromIndex,
			toAddress: txTest.toAddress,
			amount: txTest.amount,
			feeLevel: txTest.feeLevel,
			description: txTest.description,
			success: false,
			networkSupported: false,
		};

		try {
			// Check if network is supported
			if (!coinPayments.isNetworkSupported(txTest.coin)) {
				result.networkSupported = false;
				result.error = `Coin ${txTest.coin} not supported`;
				console.log(`   ❌ ${txTest.coin} not supported by coinlib`);
				unsupportedCoins.add(txTest.coin);
			} else {
				result.networkSupported = true;
				supportedCoins.add(txTest.coin);
				const payments = coinPayments.forNetwork(txTest.coin);

				// Initialize connection if needed
				if (typeof payments.init === "function") {
					console.log(`   🔌 Initializing connection...`);
					await payments.init();
				}

				try {
					// Check balance first (optional but good practice)
					console.log(`   💰 Checking balance...`);
					const payport = await payments.getPayport(txTest.fromIndex);
					console.log(`   📍 From Address: ${payport.address}`);

					try {
						const balance = await payments.getBalance(payport);
						console.log(`   💵 Balance: ${balance.confirmedBalance} ${txTest.coin}`);

						// Check if balance is sufficient (basic check)
						const balanceNum = parseFloat(balance.confirmedBalance);
						const amountNum = parseFloat(txTest.amount);

						if (balanceNum < amountNum) {
							result.warning = `Insufficient balance (${balance.confirmedBalance}) for amount (${txTest.amount})`;
							console.log(`   ⚠️  ${result.warning}`);
						}
					} catch (balanceError) {
						console.log(`   ⚠️  Could not check balance: ${balanceError instanceof Error ? balanceError.message : "Unknown error"}`);
					}

					console.log(`   🔧 Creating unsigned transaction...`);

					// Create transaction options
					const createOptions: any = {};

					// Set fee level
					if (txTest.feeLevel) {
						createOptions.feeLevel = txTest.feeLevel;
					}

					// Create the unsigned transaction
					const unsignedTx = await payments.createTransaction(txTest.fromIndex, txTest.toAddress, txTest.amount, createOptions);

					result.success = true;
					result.unsignedTransaction = {
						id: unsignedTx.id,
						status: unsignedTx.status,
						fromAddress: unsignedTx.fromAddress,
						toAddress: unsignedTx.toAddress,
						amount: unsignedTx.amount,
						fee: unsignedTx.fee,
						targetFeeLevel: unsignedTx.targetFeeLevel,
						sequenceNumber: unsignedTx.sequenceNumber,
					};
					result.estimatedFee = unsignedTx.fee ?? undefined;
					result.transactionId = unsignedTx.id ?? undefined;

					console.log(`   ✅ Transaction created successfully!`);
					console.log(`   💸 Estimated Fee: ${unsignedTx.fee} ${txTest.coin}`);
					console.log(`   🎯 Target Fee Level: ${unsignedTx.targetFeeLevel}`);
					console.log(`   📊 Status: ${unsignedTx.status}`);

					if (config.outputOptions.showDetails) {
						console.log(`   📄 Transaction Details:`);
						console.log(`      - From: ${unsignedTx.fromAddress} (index: ${unsignedTx.fromIndex})`);
						console.log(`      - To: ${unsignedTx.toAddress}`);
						console.log(`      - Amount: ${unsignedTx.amount} ${txTest.coin}`);
						console.log(`      - Fee: ${unsignedTx.fee} ${txTest.coin}`);
						if (unsignedTx.sequenceNumber) {
							console.log(`      - Sequence: ${unsignedTx.sequenceNumber}`);
						}
						if (unsignedTx.weight) {
							console.log(`      - Weight: ${unsignedTx.weight}`);
						}
					}

					successfulCreations++;
				} catch (createError) {
					result.error = createError instanceof Error ? createError.message : "Unknown error during transaction creation";
					console.log(`   ❌ Failed to create transaction: ${result.error}`);
				}

				// Cleanup connection if needed
				if (typeof payments.destroy === "function") {
					try {
						await payments.destroy();
					} catch (destroyError) {
						console.log(`   ⚠️  Warning during cleanup: ${destroyError instanceof Error ? destroyError.message : "Unknown error"}`);
					}
				}
			}
		} catch (error) {
			result.error = error instanceof Error ? error.message : "Unknown error";
			console.log(`   ❌ Error: ${result.error}`);
		}

		results.push(result);
		console.log(""); // Add spacing between tests
	}

	// Summary
	console.log("📊 TRANSACTION CREATION SUMMARY");
	console.log("═".repeat(60));
	console.log(`✅ Successful creations: ${successfulCreations}/${config.testTransactions.length}`);
	console.log(`🌐 Supported coins: ${Array.from(supportedCoins).join(", ")}`);

	if (unsupportedCoins.size > 0) {
		console.log(`❌ Unsupported coins: ${Array.from(unsupportedCoins).join(", ")}`);
	}

	// Show transaction creation breakdown
	if (successfulCreations > 0) {
		console.log("");
		console.log("🔧 TRANSACTION CREATION BREAKDOWN");
		console.log("═".repeat(40));

		results.forEach((result) => {
			if (result.success) {
				const status = `✅ Created (Fee: ${result.estimatedFee} ${result.coin})`;
				console.log(`${getCoinEmoji(result.coin)} ${result.coin}: ${status}`);
			}
		});
	}

	// Export results to JSON if requested
	if (config.outputOptions.exportToJSON) {
		const outputPath = path.join(__dirname, config.outputOptions.jsonFileName);
		const exportData = {
			timestamp: new Date().toISOString(),
			network: config.network,
			summary: {
				totalTests: config.testTransactions.length,
				successfulCreations,
				supportedCoins: Array.from(supportedCoins),
				unsupportedCoins: Array.from(unsupportedCoins),
			},
			results,
		};

		try {
			fs.writeFileSync(outputPath, JSON.stringify(exportData, null, 2));
			console.log("");
			console.log(`📁 Results exported to: ${config.outputOptions.jsonFileName}`);
		} catch (exportError) {
			console.error(`❌ Failed to export results: ${exportError instanceof Error ? exportError.message : "Unknown error"}`);
		}
	}

	console.log("");
	console.log("🏁 Transaction creation testing completed!");
}

// Helper function to handle graceful shutdown
process.on("SIGINT", () => {
	console.log("\n🛑 Received interrupt signal, shutting down gracefully...");
	process.exit(0);
});

process.on("unhandledRejection", (reason, promise) => {
	console.error("Unhandled Rejection at:", promise, "reason:", reason);
	process.exit(1);
});

// Run the test
testCreateTransaction().catch((error) => {
	console.error("❌ Fatal error during transaction creation testing:", error);
	process.exit(1);
});
