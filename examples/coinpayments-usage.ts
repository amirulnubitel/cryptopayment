/**
 * Sample usage demonstration for Coinlib class
 *
 * This example shows how to:
 * 1. Initialize Coinlib with different configurations
 * 2. Derive cryptocurrency accounts and addresses
 * 3. Get account information and balances
 * 4. Handle different network types (mainnet/testnet)
 * 5. Work with different cryptocurrencies
 * 6. Proper error handling and connection management
 */

import { Coinlib, CoinlibConfig } from "../packages/coinlib";
// import { Coinlib } from "../dist";
// import type { CoinlibConfig } from "../dist";

// Sample mnemonic for consistent testing (DO NOT use in production)
const SAMPLE_MNEMONIC = "expand cotton side explain height property coil quality honey inhale demise now";

async function demonstrateCoinlibUsage() {
	console.log("🚀 Coinlib Usage Demonstration");
	console.log("====================================\n");

	try {
		// 1. Basic initialization with Bitcoin
		console.log("1. 📦 Basic Initialization");
		console.log("--------------------------");

		const bitcoinConfig: CoinlibConfig = {
			coins: "ADA",
			network: "testnet",
			seed: SAMPLE_MNEMONIC,
			// proxy: {
			// 	host: "51.89.219.42",
			// 	port: 9050,
			// 	type: 5,
			// },
			debug: true,
		};

		const coinlib = new Coinlib(bitcoinConfig);
		// console.log(`✅ Initialized Coinlib for ${bitcoinConfig.coins} on ${bitcoinConfig.network}`);
		// console.log(`📱 Network: ${coinlib.network}`);
		// console.log(`🪙 Coin: ${coinlib.coins}\n`);

		// 2. Derive accounts

		// const addressIndex = 0;
		// const accountIndex = 0;
		// const privateKey = "cVXwn5NDjArj3LKUg68d2KYFHTm3zDNHM8tktj1QpnWMGMC8wq9F";
		const privateKey = "6832a8dc29149b70a28c447a7a8e470b61f0975b248e329ba1d1e50858e0354b32cef043ca94cf42aac74ec0477093c4dc4d723d0c04bd8c91feb1f44727f021d7ec8c5c92eb3ded9e44ac8865f4b354180282218f4f5482667dab3fbaf76f09";
		const stakePrivateKey = "0877123cc016d4f29990a003486b28d51d67c3cbff25f8290640b08c55e0354b854f6721edd2227f7eaad4df931f25bf95918bb45628a8eda3a48ac962fe1e06f5bd98e43d22d51b3fd606917b4e2448d3d827e62d7f9e1b51b2f3faa1ea00fe";
		const xpub = "89a8651b243402bba4cf89ea6bd945c63138088b22921157d93bc75aa61fca12b03e72c7c28886c6168cfaad9de84029012a9ff2368870a777549ccd613af78f";
		const poolId = "pool12f5aga2taapntd0922pp3grp66gymv4n6e9w4lap3lkdjvja8gt";
		const stakeAddress = "stake_test1upwsfx4calrer962t39g55yz6g0229r20peq4qjuew9ufhs2ykvtd";
		const fromAddress = "addr_test1qp5v97sqhz0kjv3kwa437lq2u5kslnzpzxn5y8cc6pde3njaqjdt3m78jxt55hz23fgg95s7552x57rjp2p9ejutcn0qd43nkm";
		const toAddress = "addr_test1qr7yywfdtkck6l2rncvmdju8zene4t3vr3zyyrj482d0uz33yghn4mx53knxruddh0wxrm00ltum4mntlg6apemh7sxsxfm4ac";
		const amount = "9995";
		const feeRate = "";

		// const datas = await coinlib.signTransaction(privateKey, fromAddress, toAddress, amount, feeRate, { stakePrivateKey, xpub });
		const datas = await coinlib.stakeTransaction(privateKey, fromAddress, feeRate, amount, { stakePrivateKey, xpub, poolId });
		// const datas = await coinlib.stakeStopTransaction(privateKey, fromAddress, stakeAddress, { stakePrivateKey, xpub });

		// const privateKey = "0x17b8dd5e1923b4d7778b95de1eb13d97d03fd7d8c622626fc5781b244d2c3c3d";
		// const fromAddress = "0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9";
		// const fromCoins = "USDT";
		// const toCoins = "ETH";
		// const amount = "3";
		// const datas = await coinlib.swapTransaction(privateKey, fromAddress, fromCoins, toCoins, amount);
		const data = await coinlib.broadcastTransaction(datas.hash);
		// const data = await coinlib.getBalance("89a8651b243402bba4cf89ea6bd945c63138088b22921157d93bc75aa61fca12b03e72c7c28886c6168cfaad9de84029012a9ff2368870a777549ccd613af78f");
		// const data = await coinlib.getAccountUtxo("GDWM7I4YGVIQR45QOPSUQXSHANJSTRU5CUH3ENW5RQI3DXDCLELEPHPZ");
		// const data = await coinlib.getTransactionHistory("GDWM7I4YGVIQR45QOPSUQXSHANJSTRU5CUH3ENW5RQI3DXDCLELEPHPZ", {
		// 	details: "txs",
		// });

		// const data = await coinlib.getBalance(fromAddress);

		console.log(`📍 Data`, data);
	} catch (error) {
		console.error(`❌ Error in main demonstration: ${error}`);
	}
}

(async () => {
	await demonstrateCoinlibUsage();
})();
