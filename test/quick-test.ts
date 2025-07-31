#!/usimport { CoinPaymentsSDK, NetworkType } from '../trezor/coinlib/index.js';/bin/env ts-node
/**
 * Quick CoinPaymentsSDK Test - Simple test script
 */

import { CoinPaymentsSDK, NetworkType } from "../trezor/coinlib";

async function quickTest() {
	console.log("🚀 Quick CoinPaymentsSDK Test\n");

	try {
		// Create SDK instance
		console.log("1. Creating SDK instance...");
		const sdk = new CoinPaymentsSDK({
			network: NetworkType.Mainnet,
			debug: true,
			autoConnect: false,
		});

		// Initialize with Bitcoin only for quick test
		console.log("2. Initializing with Bitcoin...");
		await sdk.initialize(["BTC"]);
		console.log("   ✓ Initialized coins:", sdk.getInitializedCoins());

		// Connect to Bitcoin network
		console.log("3. Connecting to Bitcoin network...");
		await sdk.connect("BTC");
		console.log("   ✓ Connected to Bitcoin");

		// Get server info
		console.log("4. Getting server information...");
		const serverInfo = await sdk.getServerInfo("BTC");
		console.log("   ✓ Server Info:", {
			name: serverInfo.name,
			version: serverInfo.version,
			blockHeight: serverInfo.blockHeight,
			network: serverInfo.network,
		});

		// Test account info with a known Bitcoin address
		console.log("5. Getting account information...");
		const testAddress = "1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2";
		const accountInfo = await sdk.getAccountInfo("BTC", {
			descriptor: testAddress,
			details: "basic",
		});
		console.log("   ✓ Account Info:", {
			balance: accountInfo.balance,
			empty: accountInfo.empty,
			totalTxs: accountInfo.history.total,
		});

		// Test fee estimation
		console.log("6. Estimating fees...");
		const feeEstimate = await sdk.estimateFee("BTC");
		console.log("   ✓ Fee Estimate:", feeEstimate);

		// Cleanup
		console.log("7. Cleaning up...");
		await sdk.destroy();
		console.log("   ✓ SDK destroyed");

		console.log("\n✅ Quick test completed successfully!");
	} catch (error) {
		console.error("\n❌ Quick test failed:", error);
		process.exit(1);
	}
}

// Run if executed directly
const isMainModule = process.argv[1].endsWith("quick-test.ts") || process.argv[1].endsWith("quick-test.js");
if (isMainModule) {
	quickTest().catch(console.error);
}

export { quickTest };
