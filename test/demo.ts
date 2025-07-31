#!/usr/bin/env ts-node
/**
 * CoinPaymentsSDK Demo Script
 *
 * This script demonstrates basic usage of the CoinPaymentsSDK
 * and can serve as a starting point for your own implementation.
 */

import { CoinPaymentsSDK, CoinUtils, NetworkType, SupportedCoinPaymentsSymbol } from "../trezor/coinlib/index.js";

async function runDemo() {
	console.log("🚀 CoinPaymentsSDK Demo\n");
	console.log("This demo shows how to use the CoinPaymentsSDK for basic operations.\n");

	// Example 1: Create SDK for multiple coins
	console.log("📋 Example 1: Multi-coin SDK Setup");
	console.log("=====================================");

	const sdk = new CoinPaymentsSDK({
		network: NetworkType.Mainnet,
		coins: ["BTC", "ETH"] as SupportedCoinPaymentsSymbol[],
		debug: false,
		autoConnect: true,
	});

	try {
		await sdk.initialize();
		console.log("✓ SDK initialized with coins:", sdk.getInitializedCoins());
		console.log("✓ Network:", sdk.network);
		console.log("");

		// Example 2: Get server information
		console.log("📡 Example 2: Server Information");
		console.log("================================");

		const btcInfo = await sdk.getServerInfo("BTC");
		console.log("BTC Server Info:", {
			name: btcInfo.name,
			version: btcInfo.version,
			blockHeight: btcInfo.blockHeight,
		});
		console.log("");

		// Example 3: Check account balance
		console.log("💰 Example 3: Account Information");
		console.log("=================================");

		const testAddress = "1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2";
		const accountInfo = await sdk.getAccountInfo("BTC", {
			descriptor: testAddress,
			details: "basic",
		});

		console.log(`Address: ${testAddress}`);
		console.log("Account Info:", {
			balance: accountInfo.balance + " satoshis",
			isEmpty: accountInfo.empty,
			totalTransactions: accountInfo.history.total,
		});
		console.log("");

		// Example 4: Fee estimation
		console.log("🧮 Example 4: Fee Estimation");
		console.log("============================");

		const fees = await sdk.estimateFee("BTC", {
			blocks: [1, 6, 12],
		});

		console.log("BTC Fee Estimates:");
		fees.forEach((fee, index) => {
			const blocks = [1, 6, 12][index];
			console.log(`  ${blocks} block(s): ${fee.feePerUnit} sat/vB`);
		});
		console.log("");

		await sdk.destroy();
		console.log("✓ SDK cleaned up");
	} catch (error) {
		console.error("❌ Error:", error);
		await sdk.destroy();
	}

	console.log("\n🎯 Next Steps:");
	console.log("==============");
	console.log("1. Copy this demo code to your own project");
	console.log("2. Modify the configuration for your needs");
	console.log("3. Add your own addresses and logic");
	console.log("4. Implement transaction creation and broadcasting");
	console.log("5. Set up real-time notifications for your addresses");
	console.log("");
	console.log("📚 Available Commands:");
	console.log("npm run test:sdk        - Run comprehensive tests");
	console.log("npm run test:sdk:quick  - Run quick test");
	console.log("tsx test/demo.ts        - Run this demo");
}

// Run demo if executed directly
const isMainModule = process.argv[1].endsWith("demo.ts") || process.argv[1].endsWith("demo.js");
if (isMainModule) {
	runDemo().catch(console.error);
}

export { runDemo };
