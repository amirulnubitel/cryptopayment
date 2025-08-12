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
			coins: "USDT",
			network: "mainnet",
			seed: SAMPLE_MNEMONIC,
			// proxy: {
			// 	host: "51.89.219.42",
			// 	port: 9050,
			// 	type: 5,
			// },
			debug: true,
		};

		const coinPayments = new CoinPayments(bitcoinConfig);
		// console.log(`✅ Initialized CoinPayments for ${bitcoinConfig.coins} on ${bitcoinConfig.network}`);
		// console.log(`📱 Network: ${coinPayments.network}`);
		// console.log(`🪙 Coin: ${coinPayments.coins}\n`);

		// 2. Derive accounts

		// const addressIndex = 0;
		// const accountIndex = 0;
		// const privateKey = "cVXwn5NDjArj3LKUg68d2KYFHTm3zDNHM8tktj1QpnWMGMC8wq9F";
		// // const privateKey = "cVzCS5WBFystXj95h2vxQyK3tHAUgbMyDcWmqLoN7JheYmx33u3s";

		// const fromAddress = "tb1pcc262exa9vct2ckca73thu05l85p6fxv3cv7efs2z5nuu0xm4tfs4w4mp8";
		// const toAddress = "tb1prpy9wgjj49gdsucu4cls5yq8pvyxt5x90th08ffm4kgxdhtwwnxqf7kpn0";
		// const amount = 0.001;
		// const feeRate = 0.000005;

		// const data = await coinPayments.signTransaction(privateKey, fromAddress, toAddress, amount, feeRate);

		const privateKey = "0x17b8dd5e1923b4d7778b95de1eb13d97d03fd7d8c622626fc5781b244d2c3c3d";
		const fromAddress = "0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9";
		const fromCoins = "USDT";
		const toCoins = "ETH";
		const amount = "3";
		const datas = await coinPayments.swapTransaction(privateKey, fromAddress, fromCoins, toCoins, amount);
		const data = await coinPayments.broadcastTransaction(datas.hash);
		// const data = await coinPayments.getBalance("tb1pcc262exa9vct2ckca73thu05l85p6fxv3cv7efs2z5nuu0xm4tfs4w4mp8");
		// const data = await coinPayments.getAccountUtxo("GDWM7I4YGVIQR45QOPSUQXSHANJSTRU5CUH3ENW5RQI3DXDCLELEPHPZ");
		// const data = await coinPayments.getTransactionHistory("GDWM7I4YGVIQR45QOPSUQXSHANJSTRU5CUH3ENW5RQI3DXDCLELEPHPZ", {
		// 	details: "txs",
		// });

		// const data = await coinPayments.getBalance(fromAddress);

		console.log(`📍 Data`, data);
	} catch (error) {
		console.error(`❌ Error in main demonstration: ${error}`);
	}
}

(async () => {
	await demonstrateCoinPaymentsUsage();
})();
