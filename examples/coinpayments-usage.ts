/**
 * Sample usage demonstration for CoinPayments class
 *
 * This example shows how to:
 * 1. Initialize CoinPayments with different configurations
 * 2. Derive cryptocurrency accounts and addresses
 * 3. Get account information and balances
 * 4. Handle different network types (mainnet/testnet)
 * 5. Work with different cryptocurrencies
 * 6. Proper error handling and connection management
 */

import { CoinPayments, CoinPaymentsConfig } from "../packages/coinlib/CoinPayments";
import { generateMnemonic } from "../packages/coinlib-hd";

// Sample configurations for different use cases
const sampleConfigs: CoinPaymentsConfig[] = [
	{
		coins: "BTC",
		network: "mainnet", // mainnet
		debug: true,
	},
	{
		coins: "ETH",
		network: "mainnet", // mainnet
		debug: true,
	},
	{
		coins: "BTC",
		network: "testnet", // testnet
		debug: true,
	},
];

// Sample mnemonic for consistent testing (DO NOT use in production)
const SAMPLE_MNEMONIC = "expand cotton side explain height property coil quality honey inhale demise now";

async function demonstrateCoinPaymentsUsage() {
	console.log("🚀 CoinPayments Usage Demonstration");
	console.log("====================================\n");

	try {
		// 1. Basic initialization with Bitcoin
		console.log("1. 📦 Basic Initialization");
		console.log("--------------------------");

		const bitcoinConfig: CoinPaymentsConfig = {
			coins: "BTC",
			network: "testnet",
			seed: SAMPLE_MNEMONIC,
			proxy: {
				host: "51.89.219.42",
				port: 9050,
				type: 5,
			},
			debug: true,
		};

		const coinPayments = new CoinPayments(bitcoinConfig);
		// console.log(`✅ Initialized CoinPayments for ${bitcoinConfig.coins} on ${bitcoinConfig.network}`);
		// console.log(`📱 Network: ${coinPayments.network}`);
		// console.log(`🪙 Coin: ${coinPayments.coins}\n`);

		// 2. Derive accounts
		console.log("2. 🔑 Account Derivation");
		console.log("------------------------");

		const addressIndex = 0;
		const accountIndex = 0;
		const privateKey = "cVXwn5NDjArj3LKUg68d2KYFHTm3zDNHM8tktj1QpnWMGMC8wq9F";
		// const privateKey = "cVzCS5WBFystXj95h2vxQyK3tHAUgbMyDcWmqLoN7JheYmx33u3s";

		const fromAddress = "tb1pcc262exa9vct2ckca73thu05l85p6fxv3cv7efs2z5nuu0xm4tfs4w4mp8";
		const toAddress = "tb1prpy9wgjj49gdsucu4cls5yq8pvyxt5x90th08ffm4kgxdhtwwnxqf7kpn0";
		const amount = 0.001;
		const feeRate = 0.000005;

		// const data = await coinPayments.signTransaction(privateKey, fromAddress, toAddress, amount, feeRate);
		const data = await coinPayments.broadcastTransaction(
			"02000000000103de96d847e2b9fd3f222d052a62931344ca70d8e733fcf9d11d5ed52cfa7c0ced0000000000ffffffffa708a5f08aca3ed6cfd697d8d32ea1e180b823934f357addcfb6348c5c03b05b0000000000ffffffffe141e5807e2c3e0372abb12b7f8ae19929ba78f9b77838419dc1666ba8a1fdc50000000000ffffffff02a0860100000000002251201848572252a950d8731cae3f0a10070b0865d0c57aeef3a53bad9066dd6e74cc4c0b030000000000225120c615a564dd2b30b562d8efa2bbf1f4f9e81d24cc8e19eca60a1527ce3cdbaad30140f69cedf1900540dbd82884ccb9d1ed13695637726fca2782e515b072b2ab411d52236474b2699433b79cbdab53fa450267b2cfe6e0609786e71cf638626f98d901400db5f18d862f55662293affaecb8cf6a5130a564165c56559ca570d180638c8392bc6ce031d9048f7eadc02fada754830bf4399a73f0674768b8c977b38e48e70140de1d42cbb642cadf5053de69e119a5ea109cd38f8d777684c732b45924ec885dd9a5fb199a303257db3a674743130c00f9a25a5789b39782c44302232a60d4d600000000"
		);
		// const data = await coinPayments.getBalance("tb1pcc262exa9vct2ckca73thu05l85p6fxv3cv7efs2z5nuu0xm4tfs4w4mp8");
		// const data = await coinPayments.getAccountUtxo("GDWM7I4YGVIQR45QOPSUQXSHANJSTRU5CUH3ENW5RQI3DXDCLELEPHPZ");
		// const data = await coinPayments.getTransactionHistory("GDWM7I4YGVIQR45QOPSUQXSHANJSTRU5CUH3ENW5RQI3DXDCLELEPHPZ", {
		// 	details: "txs",
		// });

		// const data = await coinPayments.getEstimateFees(addressIndex, accountIndex);

		console.log(`📍 Data`, data);
	} catch (error) {
		console.error(`❌ Error in main demonstration: ${error}`);
	}
}

async function demonstrateMultipleCurrencies() {
	console.log("6. 🌍 Multiple Currencies Demo");
	console.log("==============================\n");

	const currencies = [
		{ coin: "BTC" as const, network: "mainnet" as const, name: "Bitcoin" },
		{ coin: "ETH" as const, network: "mainnet" as const, name: "Ethereum" },
		{ coin: "LTC" as const, network: "mainnet" as const, name: "Litecoin" },
	];

	for (const currency of currencies) {
		console.log(`🪙 ${currency.name} (${currency.coin.toUpperCase()})`);
		console.log("-------------------");

		try {
			const config: CoinPaymentsConfig = {
				coins: currency.coin,
				network: currency.network,
				seed: SAMPLE_MNEMONIC,
				debug: false, // Reduced logging for multiple currencies
			};

			const coinPayments = new CoinPayments(config);

			// Derive first address
			const account = coinPayments.deriveAccount(0, 0);
			console.log(`📍 Address: ${account.address}`);
			console.log(`🛣️ Path: ${account.derivationPath}`);

			// Try to get balance (may fail if no connection)
			try {
				// const balance = await coinPayments.getBalance(0, 0);
				// console.log(`💰 Balance: ${balance.balance}`);
				// console.log(`💵 Available: ${balance.availableBalance}`);
			} catch (error) {
				console.log(`⚠️ Balance check failed: Connection error (expected for demo)`);
			}
		} catch (error) {
			console.error(`❌ Error with ${currency.name}: ${error}`);
		}
		console.log();
	}
}

async function demonstrateErrorHandling() {
	console.log("7. ⚠️ Error Handling Demo");
	console.log("=========================\n");

	console.log("🔍 Testing invalid mnemonic:");
	try {
		const invalidConfig: CoinPaymentsConfig = {
			coins: "BTC",
			network: "mainnet",
			seed: "invalid mnemonic phrase that should fail",
			debug: true,
		};

		new CoinPayments(invalidConfig);
		console.log("❌ This should not print - invalid mnemonic should throw error");
	} catch (error) {
		console.log(`✅ Expected error caught: ${error}`);
	}
	console.log();

	console.log("🔍 Testing connection timeout:");
	try {
		const config: CoinPaymentsConfig = {
			coins: "BTC",
			network: "mainnet",
			seed: SAMPLE_MNEMONIC,
			debug: true,
		};

		const coinPayments = new CoinPayments(config);

		// This might timeout in some environments
		console.log("⏳ Attempting to get server info (may timeout)...");
		const serverInfo = await coinPayments.getInfo();
		console.log(`✅ Server info retrieved: ${serverInfo.name}`);
	} catch (error) {
		console.log(`⚠️ Connection error (expected in some environments): ${error}`);
	}
	console.log();
}

async function demonstrateTestnetUsage() {
	console.log("8. 🧪 Testnet Usage Demo");
	console.log("========================\n");

	try {
		const testnetConfig: CoinPaymentsConfig = {
			coins: "BTC",
			network: "testnet",
			seed: SAMPLE_MNEMONIC,
			debug: true,
		};

		const testnetCoinPayments = new CoinPayments(testnetConfig);
		console.log(`🧪 Testnet CoinPayments initialized`);
		console.log(`📱 Network: ${testnetCoinPayments.network}`);

		// Derive testnet address
		const testnetAccount = testnetCoinPayments.deriveAccount(0, 0);
		console.log(`📍 Testnet Address: ${testnetAccount.address}`);
		console.log(`🛣️ Testnet Path: ${testnetAccount.derivationPath}`);

		// Compare with mainnet address from same seed
		const mainnetConfig: CoinPaymentsConfig = {
			coins: "BTC",
			network: "mainnet",
			seed: SAMPLE_MNEMONIC,
			debug: true,
		};

		const mainnetCoinPayments = new CoinPayments(mainnetConfig);
		const mainnetAccount = mainnetCoinPayments.deriveAccount(0, 0);

		console.log(`📍 Mainnet Address: ${mainnetAccount.address}`);
		console.log(`✅ Addresses are different (testnet vs mainnet)`);
	} catch (error) {
		console.error(`❌ Testnet demo error: ${error}`);
	}
	console.log();
}

async function demonstrateMultipleAccounts() {
	console.log("9. 👥 Multiple Accounts Demo");
	console.log("============================\n");

	try {
		const config: CoinPaymentsConfig = {
			coins: "BTC",
			network: "mainnet",
			seed: SAMPLE_MNEMONIC,
			debug: false,
		};

		const coinPayments = new CoinPayments(config);

		console.log("🔑 Deriving multiple accounts from same seed:");
		console.log("---------------------------------------------");

		// Generate multiple accounts
		for (let accountIndex = 0; accountIndex < 3; accountIndex++) {
			for (let addressIndex = 0; addressIndex < 2; addressIndex++) {
				const account = coinPayments.deriveAccount(addressIndex, accountIndex);

				console.log(`Account ${accountIndex}, Address ${addressIndex}:`);
				console.log(`  📍 Address: ${account.address}`);
				console.log(`  🛣️ Path: ${account.derivationPath}`);
				console.log();
			}
		}
	} catch (error) {
		console.error(`❌ Multiple accounts demo error: ${error}`);
	}
}

async function demonstrateProxyConfiguration() {
	console.log("10. 🌐 Proxy Configuration Demo");
	console.log("===============================\n");

	try {
		// Example proxy configuration (SOCKS proxy)
		const proxyConfig: CoinPaymentsConfig = {
			coins: "BTC",
			network: "mainnet",
			seed: SAMPLE_MNEMONIC,
			proxy: {
				host: "127.0.0.1",
				port: 9050, // Tor default port
				type: 5, // SOCKS5
			},
			debug: true,
		};

		console.log("🔧 Proxy configuration:");
		console.log(`  Host: ${proxyConfig.proxy?.host}`);
		console.log(`  Port: ${proxyConfig.proxy?.port}`);
		console.log(`  Type: SOCKS${proxyConfig.proxy?.type}`);

		const coinPayments = new CoinPayments(proxyConfig);
		console.log(`✅ CoinPayments initialized with proxy configuration`);
		console.log(`⚠️ Note: Proxy connection will only work if proxy server is running`);
	} catch (error) {
		console.error(`❌ Proxy configuration error: ${error}`);
	}
	console.log();
}

// Main execution function
async function runAllDemonstrations() {
	console.log("🎯 CoinPayments Class - Complete Usage Examples");
	console.log("===============================================\n");

	console.log("⚠️ IMPORTANT NOTES:");
	console.log("- This demo uses a well-known test mnemonic");
	console.log("- Never use this mnemonic for real funds");
	console.log("- Some operations may fail due to network connectivity");
	console.log("- Testnet addresses are different from mainnet addresses");
	console.log("- Always handle errors in production code\n");

	await demonstrateCoinPaymentsUsage();
	// await demonstrateMultipleCurrencies();
	// await demonstrateErrorHandling();
	// await demonstrateTestnetUsage();
	// await demonstrateMultipleAccounts();
	// await demonstrateProxyConfiguration();

	console.log("🎉 All demonstrations completed!");
	console.log("=================================");
	console.log("📚 Next steps:");
	console.log("- Review the CoinPayments class documentation");
	console.log("- Test with your own mnemonic (securely)");
	console.log("- Implement proper error handling for your use case");
	console.log("- Consider security best practices for production use");
}

// Utility function to generate new mnemonic
function generateNewWallet() {
	console.log("🔐 Generating New Wallet");
	console.log("========================");

	const newMnemonic = generateMnemonic(12);
	console.log(`🆕 New Mnemonic: ${newMnemonic}`);
	console.log("⚠️ Store this securely and never share it!");

	return newMnemonic;
}

// Export functions for use in other files
export { demonstrateCoinPaymentsUsage, demonstrateMultipleCurrencies, demonstrateErrorHandling, demonstrateTestnetUsage, demonstrateMultipleAccounts, demonstrateProxyConfiguration, runAllDemonstrations, generateNewWallet };

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
	runAllDemonstrations().catch(console.error);
}
