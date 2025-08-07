import { CoinPayments } from "./dist/index.js";

console.log("Testing CoinPayments import...");

try {
	const wallet = new CoinPayments({
		network: "mainnet",
		coins: "BTC",
	});
	console.log("✅ CoinPayments imported and instantiated successfully!");
	console.log("Available coins:", wallet.getSupportedCoinsByNetwork());
} catch (error) {
	console.error("❌ Error importing CoinPayments:", error.message);
}
