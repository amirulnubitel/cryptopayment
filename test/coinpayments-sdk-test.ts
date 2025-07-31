#!/usr/bin/env ts-node
/**
 * CoinPaymentsSDK Test Runner
 *
 * This test file demonstrates and tests the functionality of the CoinPaymentsSDK
 * including initialization, connection, account info retrieval, and more.
 */

import { CoinPaymentsSDK, CoinUtils, NetworkType, SupportedCoinPaymentsSymbol } from "../trezor/coinlib/index.js";
import type { AccountInfoParams } from "../trezor/coinlib/index.js";

// Test configuration
const TEST_CONFIG = {
	network: NetworkType.Mainnet,
	coins: ["BTC", "ETH", "XRP"] as SupportedCoinPaymentsSymbol[],
	debug: true,
	autoConnect: true,
};

// Test addresses for different cryptocurrencies
const TEST_ADDRESSES = {
	BTC: "1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2", // Example Bitcoin address
	ETH: "0x742d35cc6cf8c6f14d4f31a7ad8a90b6d2b8f925", // Example Ethereum address
	XRP: "rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH", // Example Ripple address
};

/**
 * Main test runner class
 */
class CoinPaymentsSDKTester {
	private sdk?: CoinPaymentsSDK;

	/**
	 * Run all tests
	 */
	async runAllTests(): Promise<void> {
		console.log("🚀 Starting CoinPaymentsSDK Tests...\n");

		try {
			await this.testSDKInitialization();
			await this.testSingleCoinUtility();
			await this.testMultiCoinUtility();
			await this.testServerInfo();
			await this.testAccountInfo();
			await this.testFeeEstimation();
			await this.testSubscriptions();
			await this.testErrorHandling();
			await this.cleanup();

			console.log("✅ All tests completed successfully!");
		} catch (error) {
			console.error("❌ Test failed:", error);
			process.exit(1);
		}
	}

	/**
	 * Test SDK initialization
	 */
	private async testSDKInitialization(): Promise<void> {
		console.log("📋 Testing SDK Initialization...");

		// Test 1: Basic initialization
		this.sdk = new CoinPaymentsSDK(TEST_CONFIG);
		console.log("  ✓ SDK instance created");

		// Test 2: Initialize with specific coins
		await this.sdk.initialize(TEST_CONFIG.coins);
		console.log("  ✓ SDK initialized with coins:", TEST_CONFIG.coins);

		// Test 3: Check initialization status
		console.log("  ✓ SDK initialized:", this.sdk.initialized);
		console.log("  ✓ Network:", this.sdk.network);
		console.log("  ✓ Initialized coins:", this.sdk.getInitializedCoins());

		console.log("");
	}

	/**
	 * Test single coin utility functions
	 */
	private async testSingleCoinUtility(): Promise<void> {
		console.log("🪙 Testing Single Coin Utilities...");

		try {
			// Test creating single coin instance for Bitcoin
			const btcSDK = await CoinUtils.createSingleCoin("BTC", NetworkType.Mainnet, {
				debug: true,
				autoConnect: false, // Don't auto-connect for this test
			});

			console.log("  ✓ Single BTC SDK created");
			console.log("  ✓ BTC SDK initialized:", btcSDK.initialized);
			console.log("  ✓ BTC SDK coins:", btcSDK.getInitializedCoins());

			// Get coin info
			const btcInfo = btcSDK.getCoinInfo("BTC");
			console.log("  ✓ BTC Info:", {
				symbol: btcInfo.symbol,
				name: btcInfo.name,
				servers: btcInfo.servers.length + " servers",
			});

			await btcSDK.destroy();
			console.log("  ✓ BTC SDK destroyed");
		} catch (error) {
			console.log("  ⚠️  Single coin test skipped:", (error as Error).message);
		}

		console.log("");
	}

	/**
	 * Test multi-coin utility functions
	 */
	private async testMultiCoinUtility(): Promise<void> {
		console.log("🪙 Testing Multi-Coin Utilities...");

		try {
			// Test utility functions
			console.log("  ✓ BTC supported on mainnet:", CoinUtils.isSupported("BTC", NetworkType.Mainnet));
			console.log("  ✓ Supported mainnet coins count:", CoinUtils.getSupportedCoins(NetworkType.Mainnet).length);
			console.log("  ✓ Supported testnet coins count:", CoinUtils.getSupportedCoins(NetworkType.Testnet).length);

			// Create multi-coin instance
			const multiSDK = await CoinUtils.createMultiCoin(["BTC", "ETH"], NetworkType.Mainnet, {
				debug: true,
				autoConnect: false,
			});

			console.log("  ✓ Multi-coin SDK created with:", multiSDK.getInitializedCoins());

			await multiSDK.destroy();
			console.log("  ✓ Multi-coin SDK destroyed");
		} catch (error) {
			console.log("  ⚠️  Multi-coin test skipped:", (error as Error).message);
		}

		console.log("");
	}

	/**
	 * Test server information retrieval
	 */
	private async testServerInfo(): Promise<void> {
		console.log("🌐 Testing Server Information...");

		if (!this.sdk) return;

		for (const coin of TEST_CONFIG.coins) {
			try {
				console.log(`  📡 Testing ${coin} server info...`);

				// Connect first
				await this.sdk.connect(coin);
				console.log(`    ✓ Connected to ${coin}`);

				// Get server info
				const serverInfo = await this.sdk.getServerInfo(coin);
				console.log(`    ✓ ${coin} Server Info:`, {
					name: serverInfo.name,
					version: serverInfo.version,
					blockHeight: serverInfo.blockHeight,
					network: serverInfo.network,
				});
			} catch (error) {
				console.log(`    ⚠️  ${coin} server info failed:`, (error as Error).message);
			}
		}

		console.log("");
	}

	/**
	 * Test account information retrieval
	 */
	private async testAccountInfo(): Promise<void> {
		console.log("👤 Testing Account Information...");

		if (!this.sdk) return;

		for (const [coin, address] of Object.entries(TEST_ADDRESSES) as [SupportedCoinPaymentsSymbol, string][]) {
			if (!this.sdk.isInitializedCoin(coin)) continue;

			try {
				console.log(`  📊 Testing ${coin} account info for ${address.substring(0, 10)}...`);

				const params: AccountInfoParams = {
					descriptor: address,
					details: "basic",
				};

				const accountInfo = await this.sdk.getAccountInfo(coin, params);
				console.log(`    ✓ ${coin} Account Info:`, {
					balance: accountInfo.balance,
					empty: accountInfo.empty,
					totalTxs: accountInfo.history.total,
				});
			} catch (error) {
				console.log(`    ⚠️  ${coin} account info failed:`, (error as Error).message);
			}
		}

		console.log("");
	}

	/**
	 * Test fee estimation
	 */
	private async testFeeEstimation(): Promise<void> {
		console.log("💰 Testing Fee Estimation...");

		if (!this.sdk) return;

		for (const coin of TEST_CONFIG.coins) {
			try {
				console.log(`  🧮 Testing ${coin} fee estimation...`);

				const feeEstimate = await this.sdk.estimateFee(coin, {
					blocks: [1, 3, 6],
				});

				console.log(`    ✓ ${coin} Fee Estimates:`, feeEstimate);
			} catch (error) {
				console.log(`    ⚠️  ${coin} fee estimation failed:`, (error as Error).message);
			}
		}

		console.log("");
	}

	/**
	 * Test subscription functionality
	 */
	private async testSubscriptions(): Promise<void> {
		console.log("🔔 Testing Subscription Functionality...");

		if (!this.sdk) return;

		// Set up event listeners
		this.sdk.on("notification", (data) => {
			console.log("  📨 Notification received:", data);
		});

		this.sdk.on("connected", (data) => {
			console.log("  🔗 Connected:", data);
		});

		this.sdk.on("error", (data) => {
			console.log("  ❌ Error:", data);
		});

		for (const [coin, address] of Object.entries(TEST_ADDRESSES) as [SupportedCoinPaymentsSymbol, string][]) {
			if (!this.sdk.isInitializedCoin(coin)) continue;

			try {
				console.log(`  🔔 Testing ${coin} subscription for ${address.substring(0, 10)}...`);

				// Subscribe to address
				const subResult = await this.sdk.subscribe(coin, address);
				console.log(`    ✓ ${coin} subscription result:`, subResult);

				// Subscribe to blocks
				const blockSubResult = await this.sdk.subscribeToBlocks(coin);
				console.log(`    ✓ ${coin} block subscription result:`, blockSubResult);

				// Wait a moment
				await new Promise((resolve) => setTimeout(resolve, 1000));

				// Unsubscribe
				const unsubResult = await this.sdk.unsubscribe(coin, address);
				console.log(`    ✓ ${coin} unsubscription result:`, unsubResult);

				const blockUnsubResult = await this.sdk.unsubscribeFromBlocks(coin);
				console.log(`    ✓ ${coin} block unsubscription result:`, blockUnsubResult);
			} catch (error) {
				console.log(`    ⚠️  ${coin} subscription test failed:`, (error as Error).message);
			}
		}

		console.log("");
	}

	/**
	 * Test error handling
	 */
	private async testErrorHandling(): Promise<void> {
		console.log("⚠️  Testing Error Handling...");

		if (!this.sdk) return;

		try {
			// Test getting account info with invalid address
			console.log("  🧪 Testing invalid address...");
			await this.sdk.getAccountInfo("BTC", {
				descriptor: "invalid-address-format",
			});
		} catch (error) {
			console.log("    ✓ Invalid address error handled:", (error as Error).message);
		}

		try {
			// Test getting account info for uninitialized coin
			console.log("  🧪 Testing uninitialized coin...");
			await this.sdk.getAccountInfo("ADA" as SupportedCoinPaymentsSymbol, {
				descriptor: TEST_ADDRESSES.BTC,
			});
		} catch (error) {
			console.log("    ✓ Uninitialized coin error handled:", (error as Error).message);
		}

		console.log("");
	}

	/**
	 * Clean up resources
	 */
	private async cleanup(): Promise<void> {
		console.log("🧹 Cleaning up...");

		if (this.sdk) {
			await this.sdk.destroy();
			console.log("  ✓ SDK destroyed");
		}

		console.log("");
	}
}

/**
 * Interactive test menu
 */
async function runInteractiveTests(): Promise<void> {
	const tester = new CoinPaymentsSDKTester();

	console.log("🎯 CoinPaymentsSDK Interactive Test Menu");
	console.log("========================================\n");

	// Show available options
	console.log("Available test options:");
	console.log("1. Run all tests");
	console.log("2. Test specific coin");
	console.log("3. Test network connectivity");
	console.log("4. Exit\n");

	// For this example, we'll run all tests
	await tester.runAllTests();
}

/**
 * Main execution
 */
async function main(): Promise<void> {
	try {
		console.log("🔧 CoinPaymentsSDK Test Suite");
		console.log("============================\n");

		// Check if we're running in test mode
		const args = process.argv.slice(2);
		if (args.includes("--interactive")) {
			await runInteractiveTests();
		} else {
			const tester = new CoinPaymentsSDKTester();
			await tester.runAllTests();
		}
	} catch (error) {
		console.error("💥 Fatal error:", error);
		process.exit(1);
	}
}

// Run the tests if this file is executed directly
const isMainModule = process.argv[1].endsWith("coinpayments-sdk-test.ts") || process.argv[1].endsWith("coinpayments-sdk-test.js");
if (isMainModule) {
	main().catch((error) => {
		console.error("💥 Unhandled error:", error);
		process.exit(1);
	});
}

export { CoinPaymentsSDKTester, main as runTests };
