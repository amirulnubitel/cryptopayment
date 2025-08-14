// Sample usage for Ethereum token approval and swap
import { CoinPayments, CoinPaymentsConfig } from "../packages/coinlib/CoinPayments";

// Sample mnemonic for consistent testing (DO NOT use in production)
const SAMPLE_MNEMONIC = "expand cotton side explain height property coil quality honey inhale demise now";

// Example: Swapping USDC to DAI on Ethereum mainnet
// async function swapERCtoERC() {
// 	try {
// 		const bitcoinConfig: CoinPaymentsConfig = {
// 			coins: "ETH",
// 			network: "mainnet",
// 			seed: SAMPLE_MNEMONIC,
// 			debug: true,
// 		};

// 		const coinPayments = new CoinPayments(bitcoinConfig);

// 		const privateKey = "0x17b8dd5e1923b4d7778b95de1eb13d97d03fd7d8c622626fc5781b244d2c3c3d";
// 		const fromAddress = "0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9";
// 		const fromCoins = "ETH";
// 		const toCoins = "USDT";
// 		const amount = "0.000237106";

// 		console.log("Creating ERC20 to ERC20 swap transaction...");

// 		console.log("Step 1: Creating token approval transaction...");

// 		// Step 1: Approve USDC for Uniswap to spend
// 		// const approvalTx = await coinPayments.createTokenApprovalTransaction();

// 		console.log("Approval Transaction:");

// 		console.log("\nStep 2: Creating swap transaction...");

// 		// Step 2: Execute the swap USDC → DAI
// 		const data = await coinPayments.swapTransaction(privateKey, fromAddress, fromCoins, toCoins, amount);

// 		console.log("Swap Transaction:");
// 		console.log("Raw Transaction:", data.txid);
// 		console.log("Transaction Hash:", data.hash);

// 		// TODO: Broadcast swap transaction to network
// 		// await broadcastTransaction(swapTx.txid);

// 		console.log("\nBoth transactions created successfully!");
// 		console.log("Remember to broadcast them to the network in order:");
// 		console.log("1. Approval transaction first");
// 		console.log("2. Swap transaction after approval is confirmed");
// 	} catch (error) {
// 		console.error("Error:", error);
// 	}
// }

// Example: ETH to USDC swap (no approval needed for ETH)
async function swapEthToERC20() {
	try {
		const bitcoinConfig: CoinPaymentsConfig = {
			coins: "ETH",
			network: "mainnet",
			seed: SAMPLE_MNEMONIC,
			debug: true,
		};

		const coinPayments = new CoinPayments(bitcoinConfig);

		const privateKey = "0x17b8dd5e1923b4d7778b95de1eb13d97d03fd7d8c622626fc5781b244d2c3c3d";
		const fromAddress = "0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9";
		const fromCoins = "ETH";
		const toCoins = "USDT";
		const amount = "0.000237106";

		console.log("Creating ETH to ERC20 swap transaction...");

		// No approval needed when swapping FROM ETH
		const data = await coinPayments.swapTransaction(privateKey, fromAddress, fromCoins, toCoins, amount);

		console.log("ETH → USDT Swap Transaction:");
		console.log("Raw Transaction:", data.txid);
	} catch (error) {
		console.error("Error:", error);
	}
}

// Example: USDT to ETH swap (approval needed for ETH)
async function swapERC20ToETH() {
	try {
		const bitcoinConfig: CoinPaymentsConfig = {
			coins: "YFI",
			network: "mainnet",
			seed: SAMPLE_MNEMONIC,
			debug: true,
		};

		const coinPayments = new CoinPayments(bitcoinConfig);

		const privateKey = "0x17b8dd5e1923b4d7778b95de1eb13d97d03fd7d8c622626fc5781b244d2c3c3d";
		const fromAddress = "0x01C34505A32D18E5c7e224a99cBc1f4e61FF49E9";
		const fromCoins = "YFI";
		const toCoins = "ETH";
		const amount = "0.000162";

		console.log("Creating ERC20 to ETH swap transaction...");

		// Approval and swap are handled automatically in swapTransaction
		const data = await coinPayments.swapTransaction(privateKey, fromAddress, fromCoins, toCoins, amount);

		console.log("ERC20 → ETH Swap Transaction:");
		console.log("Transaction ID:", data.txid);
	} catch (error) {
		console.error("Error:", error);
	}
}

// Run examples
// swapERCtoERC();
// swapEthToERC20();
swapERC20ToETH();
