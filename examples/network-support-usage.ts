/**
 * Example demonstrating the usage of network support configuration
 */

import {
	NetworkType,
	SupportedCoinPaymentsSymbol,
	NETWORK_SUPPORT_CONFIG,
	isCoinSupportedOnNetwork,
	getSupportedCoinsForNetwork,
	getUnsupportedCoinsForNetwork,
	validateCoinNetworkSupport,
	getNetworkSupportSummary,
	SupportedNetworkConfig,
	isSupportedNetworkConfig,
} from "../packages/coinlib-types/types.js";

// Example 1: Check if specific coins are supported on different networks
console.log("=== Coin Support Check ===");
console.log("BTC on mainnet:", isCoinSupportedOnNetwork("BTC", NetworkType.Mainnet)); // true
console.log("BTC on testnet:", isCoinSupportedOnNetwork("BTC", NetworkType.Testnet)); // true
console.log("BCH on mainnet:", isCoinSupportedOnNetwork("BCH", NetworkType.Mainnet)); // true
console.log("BCH on testnet:", isCoinSupportedOnNetwork("BCH", NetworkType.Testnet)); // false
console.log("DOGE on testnet:", isCoinSupportedOnNetwork("DOGE", NetworkType.Testnet)); // false

// Example 2: Get all supported coins for each network
console.log("\n=== Supported Coins by Network ===");
const mainnetCoins = getSupportedCoinsForNetwork(NetworkType.Mainnet);
const testnetCoins = getSupportedCoinsForNetwork(NetworkType.Testnet);

console.log("Mainnet supported coins:", mainnetCoins);
// Output: ['BCH', 'BTC', 'DOGE', 'ETH', 'LTC', 'TRX', 'XLM', 'XRP']

console.log("Testnet supported coins:", testnetCoins);
// Output: ['BTC', 'ETH', 'TRX', 'XLM', 'XRP']

// Example 3: Get unsupported coins
console.log("\n=== Unsupported Coins by Network ===");
const mainnetUnsupported = getUnsupportedCoinsForNetwork(NetworkType.Mainnet);
const testnetUnsupported = getUnsupportedCoinsForNetwork(NetworkType.Testnet);

console.log("Mainnet unsupported coins:", mainnetUnsupported); // []
console.log("Testnet unsupported coins:", testnetUnsupported); // ['BCH', 'DOGE', 'LTC']

// Example 4: Validate coin/network combinations
console.log("\n=== Validation Examples ===");
const validationResults = [validateCoinNetworkSupport("BTC", NetworkType.Mainnet), validateCoinNetworkSupport("BTC", NetworkType.Testnet), validateCoinNetworkSupport("BCH", NetworkType.Testnet), validateCoinNetworkSupport("DOGE", NetworkType.Testnet)];

validationResults.forEach((result, index) => {
	const combinations = [
		["BTC", "mainnet"],
		["BTC", "testnet"],
		["BCH", "testnet"],
		["DOGE", "testnet"],
	];

	console.log(`${combinations[index][0]} on ${combinations[index][1]}:`, result.isSupported ? "SUPPORTED" : `NOT SUPPORTED - ${result.message}`);
});

// Example 5: Get complete network support summary
console.log("\n=== Network Support Summary ===");
const summary = getNetworkSupportSummary();
console.log("Summary:", JSON.stringify(summary, null, 2));

// Example 6: Working with configurations
console.log("\n=== Configuration Examples ===");

const validConfig: SupportedNetworkConfig = {
	network: NetworkType.Mainnet,
	coinSymbol: "BTC",
};

const invalidConfig = {
	network: NetworkType.Testnet,
	coinSymbol: "BCH" as SupportedCoinPaymentsSymbol,
};

console.log("Valid config supported:", isSupportedNetworkConfig(validConfig)); // true
console.log("Invalid config supported:", isSupportedNetworkConfig(invalidConfig)); // false

// Example 7: Direct access to configuration
console.log("\n=== Direct Configuration Access ===");
console.log("All network support config:", NETWORK_SUPPORT_CONFIG);

// Example 8: Type-safe network selection
function createPaymentInstance(coin: SupportedCoinPaymentsSymbol, network: NetworkType) {
	const validation = validateCoinNetworkSupport(coin, network);

	if (!validation.isSupported) {
		throw new Error(`Cannot create payment instance: ${validation.message}`);
	}

	console.log(`✅ Creating ${coin} payment instance for ${network}`);
	// Create payment instance here...
	return { coin, network, status: "created" };
}

// Test the function
try {
	createPaymentInstance("BTC", NetworkType.Mainnet); // ✅ Works
	createPaymentInstance("ETH", NetworkType.Testnet); // ✅ Works
	createPaymentInstance("BCH", NetworkType.Testnet); // ❌ Throws error
} catch (error) {
	console.log("❌ Error:", (error as Error).message);
}

// Example 9: Filter supported coins dynamically
function getAvailableCoinsForNetwork(network: NetworkType): SupportedCoinPaymentsSymbol[] {
	return getSupportedCoinsForNetwork(network);
}

console.log("\n=== Available Coins ===");
console.log("Available for mainnet:", getAvailableCoinsForNetwork(NetworkType.Mainnet));
console.log("Available for testnet:", getAvailableCoinsForNetwork(NetworkType.Testnet));

export { validConfig, invalidConfig, createPaymentInstance, getAvailableCoinsForNetwork };
