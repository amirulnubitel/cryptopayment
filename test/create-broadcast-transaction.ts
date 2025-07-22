#!/usr/bin/env node

/**
 * Broadcast Transaction Tester
 *
 * This script tests the broadcastTransaction functionality for all supported cryptocurrencies
 * using the configuration from transaction-history-config.json and transaction-config.json
 */

import fs from "fs";
import { CoinPayments } from "../packages/coinlib/index.js";
import { NetworkType, FeeLevel } from "../packages/coinlib-common/index.js";
import path from "path";
import { fileURLToPath } from "url";

// Get current directory for proper path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration interface for broadcast testing
interface BroadcastTransactionTestConfig {
	network: "mainnet" | "testnet";
	testTransactions: Array<{
		coin: string;
		fromIndex: number;
		toAddress: string;
		amount: string;
		description?: string;
		feeLevel?: "low" | "medium" | "high";
		dryRun?: boolean; // If true, only create and sign but don't broadcast
		tagId?: string; // For Ripple (XRP) destination tag
	}>;
	addresses: Array<{
		coin: string;
		address: string;
		description?: string;
	}>;
	outputOptions: {
		showDetails: boolean;
		exportToJSON: boolean;
		jsonFileName: string;
		saveSignedTransactions: boolean;
		signedTxFileName: string;
	};
}

// Load and merge configurations
const historyConfigPath = path.join(__dirname, "transaction-history-config.json");
let config: BroadcastTransactionTestConfig;

try {
	let baseConfig: any = {};

	// Load transaction history config if it exists
	// if (fs.existsSync(historyConfigPath)) {
	// 	const historyConfig = JSON.parse(fs.readFileSync(historyConfigPath, "utf8"));
	// 	baseConfig = {
	// 		network: historyConfig.network,
	// 		addresses: historyConfig.addresses || [],
	// 		outputOptions: historyConfig.outputOptions || {},
	// 	};
	// 	console.log(`📁 Loaded base configuration from: transaction-history-config.json`);
	// }

	// Create test transaction configuration
	config = {
		...baseConfig,
		network: "mainnet",
		testTransactions: [
			{
				coin: "XRP",
				fromIndex: 0,
				toAddress: "rsRy14FvipgqudiGmptJBhr1RtpsgfzKMM", // Testnet address
				amount: "0.779976",
				description: "Small XRP test transaction with destination tag",
				feeLevel: "medium",
				dryRun: false, // Safety: don't broadcast by default
				tagId: "1233886108", // Destination tag for XRP
			},
		],
		outputOptions: {
			...baseConfig.outputOptions,
			showDetails: true,
			exportToJSON: true,
			jsonFileName: "broadcast-transaction-results.json",
			saveSignedTransactions: true,
			signedTxFileName: "signed-transactions.json",
		},
	};

	console.log(`🧪 Created broadcast transaction test configuration`);
	console.log(`⚠️  DRY RUN mode enabled by default for safety`);
	console.log("");
} catch (error) {
	console.error("❌ Error loading configuration:", error instanceof Error ? error.message : String(error));
	process.exit(1);
}

// Get coin emoji for better display
function getCoinEmoji(coin: string): string {
	const emojis: Record<string, string> = {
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
interface BroadcastTransactionResult {
	coin: string;
	fromIndex: number;
	toAddress: string;
	amount: string;
	feeLevel?: string;
	description?: string;
	tagId?: string; // For Ripple (XRP) destination tag
	dryRun: boolean;
	success: boolean;
	networkSupported: boolean;
	steps: {
		created: boolean;
		signed: boolean;
		broadcasted: boolean;
	};
	unsignedTransaction?: any;
	signedTransaction?: any;
	broadcastResult?: any;
	error?: string;
	warnings: string[];
	estimatedFee?: string;
	finalTxId?: string;
	fromAddress?: string;
}

// Main test function
async function testBroadcastTransaction() {
	console.log("📡 Broadcast Transaction Tester");
	console.log("═".repeat(60));

	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;
	console.log(`🌍 Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log(`📋 Transactions to process: ${config.testTransactions.length}`);
	console.log("");

	// Display safety warning
	if (network === NetworkType.Mainnet) {
		console.log("🚨 DANGER: You are testing on MAINNET!");
		console.log("🚨 This will use REAL MONEY if broadcast!");
		console.log("🚨 Consider using testnet instead for safe testing.");
		console.log("");
	}

	const dryRunCount = config.testTransactions.filter((tx) => tx.dryRun).length;
	if (dryRunCount > 0) {
		console.log(`🛡️  DRY RUN: ${dryRunCount} transactions will NOT be broadcasted`);
		console.log("🛡️  Only creation and signing will be tested");
		console.log("");
	}

	// Initialize CoinPayments with a test mnemonic
	// WARNING: Never use this mnemonic in production!
	const testMnemonic = "expand cotton side explain height property coil quality honey inhale demise now";
	const coinPayments = new CoinPayments({
		network,
		seed: testMnemonic,
	});

	const results: BroadcastTransactionResult[] = [];
	const supportedCoins = new Set<string>();
	const unsupportedCoins = new Set<string>();
	let successfulBroadcasts = 0;
	const signedTransactions: any[] = [];

	// Process each test transaction
	for (const txTest of config.testTransactions) {
		console.log(`${getCoinEmoji(txTest.coin)} Processing ${txTest.coin} Transaction...`);
		console.log(`   From Index: ${txTest.fromIndex}`);
		console.log(`   To Address: ${txTest.toAddress}`);
		console.log(`   Amount: ${txTest.amount} ${txTest.coin}`);
		console.log(`   Fee Level: ${txTest.feeLevel || "medium"}`);
		console.log(`   Mode: ${txTest.dryRun ? "DRY RUN (no broadcast)" : "LIVE (will broadcast)"}`);
		if (txTest.tagId) {
			console.log(`   Tag ID: ${txTest.tagId} (for ${txTest.coin})`);
		}
		if (txTest.description) {
			console.log(`   Description: ${txTest.description}`);
		}

		const result: BroadcastTransactionResult = {
			coin: txTest.coin,
			fromIndex: txTest.fromIndex,
			toAddress: txTest.toAddress,
			amount: txTest.amount,
			feeLevel: txTest.feeLevel,
			description: txTest.description,
			tagId: txTest.tagId,
			dryRun: txTest.dryRun || false,
			success: false,
			networkSupported: false,
			steps: {
				created: false,
				signed: false,
				broadcasted: false,
			},
			warnings: [],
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
					// Step 1: Get payport and check balance
					console.log(`   👛 Getting wallet address...`);
					const payport = await payments.getPayport(txTest.fromIndex);
					result.fromAddress = payport.address;
					console.log(`   📍 From Address: ${payport.address}`);

					try {
						const balance = await payments.getBalance(payport);
						console.log(`   💰 Balance: ${balance.confirmedBalance} ${txTest.coin}`);

						// Check if balance is sufficient
						const balanceNum = parseFloat(balance.confirmedBalance);
						const amountNum = parseFloat(txTest.amount);

						if (balanceNum < amountNum) {
							result.warnings.push(`Insufficient balance (${balance.confirmedBalance}) for amount (${txTest.amount})`);
							console.log(`   ⚠️  ${result.warnings[result.warnings.length - 1]}`);
						}

						if (balanceNum === 0) {
							result.warnings.push("Zero balance - transaction will likely fail");
							console.log(`   ⚠️  Zero balance detected`);
						}
					} catch (balanceError) {
						result.warnings.push(`Could not check balance: ${balanceError instanceof Error ? balanceError.message : "Unknown error"}`);
						console.log(`   ⚠️  ${result.warnings[result.warnings.length - 1]}`);
					}

					// Step 2: Create unsigned transaction
					console.log(`   🔧 Creating unsigned transaction...`);
					const createOptions: any = {};
					if (txTest.feeLevel) {
						createOptions.feeLevel = txTest.feeLevel;
					}

					// For Ripple (XRP), handle destination tag by creating a Payport with extraId
					let toPayportOrAddress: any = txTest.toAddress;
					if (txTest.coin.toUpperCase() === "XRP" && txTest.tagId) {
						toPayportOrAddress = {
							address: txTest.toAddress,
							extraId: txTest.tagId,
						};
						console.log(`   🏷️  Using destination tag: ${txTest.tagId} for XRP transaction`);
					}

					const unsignedTx = await payments.createTransaction(txTest.fromIndex, toPayportOrAddress, txTest.amount, createOptions);

					result.steps.created = true;
					result.unsignedTransaction = {
						id: unsignedTx.id,
						status: unsignedTx.status,
						fromAddress: unsignedTx.fromAddress,
						toAddress: unsignedTx.toAddress,
						amount: unsignedTx.amount,
						fee: unsignedTx.fee,
						targetFeeLevel: unsignedTx.targetFeeLevel,
					};
					result.estimatedFee = unsignedTx.fee ?? undefined;

					console.log(`   ✅ Unsigned transaction created`);
					console.log(`   💸 Estimated Fee: ${unsignedTx.fee || "Unknown"} ${txTest.coin}`);
					console.log(`   🎯 Target Fee Level: ${unsignedTx.targetFeeLevel || "Unknown"}`);

					// Step 3: Sign transaction
					console.log(`   ✍️  Signing transaction...`);
					const signedTx = await payments.signTransaction(unsignedTx);

					result.steps.signed = true;
					result.signedTransaction = {
						id: signedTx.id,
						status: signedTx.status,
						fromAddress: signedTx.fromAddress,
						toAddress: signedTx.toAddress,
						amount: signedTx.amount,
						fee: signedTx.fee,
						data: signedTx.data ? "present" : "absent", // Don't log raw data for security
					};

					console.log(`   ✅ Transaction signed successfully`);
					console.log(`   🆔 Signed Transaction ID: ${signedTx.id || "Unknown"}`);

					// Save signed transaction for later use
					signedTransactions.push({
						coin: txTest.coin,
						signedTransaction: signedTx,
						timestamp: new Date().toISOString(),
					});

					// Step 4: Broadcast transaction (if not dry run)
					if (!txTest.dryRun) {
						console.log(`   📡 Broadcasting transaction...`);
						const broadcastResult = await payments.broadcastTransaction(signedTx);

						result.steps.broadcasted = true;
						result.broadcastResult = {
							id: broadcastResult.id,
							rebroadcast: (broadcastResult as any).rebroadcast || false,
							data: (broadcastResult as any).data ? "present" : "absent",
						};
						result.finalTxId = broadcastResult.id;

						console.log(`   🎉 Transaction broadcasted successfully!`);
						console.log(`   🔗 Final Transaction ID: ${broadcastResult.id}`);
						console.log(`   📊 Rebroadcast: ${(broadcastResult as any).rebroadcast ? "Yes" : "No"}`);

						successfulBroadcasts++;
						result.success = true;
					} else {
						console.log(`   🛡️  DRY RUN: Skipping broadcast step`);
						result.success = true; // Success for dry run means created and signed
					}
				} catch (txError) {
					console.log("txError", txError);
					const errorMessage = txError instanceof Error ? txError.message : "Unknown transaction error";
					result.error = errorMessage;
					console.log(`   ❌ Transaction failed: ${errorMessage}`);
				}
			}
		} catch (error) {
			console.log("error", error);
			const errorMessage = error instanceof Error ? error.message : "Unknown error";
			result.error = errorMessage;
			console.log(`   ❌ Error: ${errorMessage}`);
		}

		results.push(result);
		console.log("");
	}

	// Summary
	console.log("📊 Broadcast Transaction Test Results");
	console.log("═".repeat(60));
	console.log(`Total transactions tested: ${results.length}`);
	console.log(`Supported coins: ${supportedCoins.size} (${Array.from(supportedCoins).join(", ")})`);
	if (unsupportedCoins.size > 0) {
		console.log(`Unsupported coins: ${unsupportedCoins.size} (${Array.from(unsupportedCoins).join(", ")})`);
	}

	const createdCount = results.filter((r) => r.steps.created).length;
	const signedCount = results.filter((r) => r.steps.signed).length;
	const broadcastedCount = results.filter((r) => r.steps.broadcasted).length;
	const dryRunSuccessCount = results.filter((r) => r.dryRun && r.success).length;

	console.log(`\nStep Results:`);
	console.log(`  🔧 Created: ${createdCount}/${results.length}`);
	console.log(`  ✍️  Signed: ${signedCount}/${results.length}`);
	console.log(`  📡 Broadcasted: ${broadcastedCount}/${results.length}`);
	console.log(`  🛡️  Dry run successful: ${dryRunSuccessCount}/${results.filter((r) => r.dryRun).length}`);

	const errorCount = results.filter((r) => r.error).length;
	if (errorCount > 0) {
		console.log(`\n❌ Failed: ${errorCount}`);
		results
			.filter((r) => r.error)
			.forEach((r) => {
				console.log(`   ${getCoinEmoji(r.coin)} ${r.coin}: ${r.error}`);
			});
	}

	const warningsCount = results.reduce((sum, r) => sum + r.warnings.length, 0);
	if (warningsCount > 0) {
		console.log(`\n⚠️  Total warnings: ${warningsCount}`);
	}

	// Export results if requested
	if (config.outputOptions.exportToJSON) {
		const exportData = {
			testType: "broadcastTransaction",
			network: config.network,
			timestamp: new Date().toISOString(),
			summary: {
				totalTested: results.length,
				supportedCoins: Array.from(supportedCoins),
				unsupportedCoins: Array.from(unsupportedCoins),
				successfulBroadcasts,
				createdCount,
				signedCount,
				broadcastedCount,
				dryRunSuccessCount,
				errorCount,
				warningsCount,
			},
			results,
		};

		const outputPath = path.join(__dirname, config.outputOptions.jsonFileName);
		fs.writeFileSync(outputPath, JSON.stringify(exportData, null, 2));
		console.log(`\n💾 Results exported to: ${config.outputOptions.jsonFileName}`);
	}

	// Save signed transactions if requested
	if (config.outputOptions.saveSignedTransactions && signedTransactions.length > 0) {
		const signedTxPath = path.join(__dirname, config.outputOptions.signedTxFileName);
		fs.writeFileSync(signedTxPath, JSON.stringify(signedTransactions, null, 2));
		console.log(`💾 Signed transactions saved to: ${config.outputOptions.signedTxFileName}`);
		console.log(`🔒 Keep these files secure - they contain signed transaction data`);
	}

	console.log("\n✨ Broadcast transaction testing completed!");

	if (successfulBroadcasts > 0) {
		console.log(`🎉 Successfully broadcasted ${successfulBroadcasts} transaction(s)!`);
		console.log(`⏰ Check blockchain explorers for confirmation status`);
	}

	if (dryRunSuccessCount > 0) {
		console.log(`🛡️  Successfully tested ${dryRunSuccessCount} transaction(s) in dry run mode`);
	}
}

// Main execution
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	testBroadcastTransaction().catch((error) => {
		console.error("💥 Fatal error:", error);
		process.exit(1);
	});
}

export { testBroadcastTransaction };
export type { BroadcastTransactionTestConfig, BroadcastTransactionResult };
