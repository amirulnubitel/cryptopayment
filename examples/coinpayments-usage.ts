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
// import { CoinPayments } from "../dist";
// import type { CoinPaymentsConfig } from "../dist";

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
			coins: "ETH",
			network: "testnet",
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
		const privateKey = "0xd7d1394217e02076f60ca4e9743cdd0574c813e62a26c7ec38e29269dc40e073";

		const fromAddress = "0x8b0ff66c41210FC084200D2DE223146Bf1E6ea70";
		const toAddress = "0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9";
		const amount = 0.001;
		const feeRate = 0.000005;

		// const datas = await coinPayments.signTransaction(privateKey, fromAddress, toAddress, amount, feeRate);

		// const privateKey = "0x17b8dd5e1923b4d7778b95de1eb13d97d03fd7d8c622626fc5781b244d2c3c3d";
		// const fromAddress = "0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9";
		// const fromCoins = "USDT";
		// const toCoins = "ETH";
		// const amount = "3";
		// const datas = await coinPayments.swapTransaction(privateKey, fromAddress, fromCoins, toCoins, amount);
		// const data = await coinPayments.broadcastTransaction(datas.hash);
		const data = await coinPayments.getBalance("0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9");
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
