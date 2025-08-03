/**
 * Example demonstrating how to use the migrated blockchain client
 * This shows both the legacy Blockbook API and the new worker-based BlockchainLink API
 */

import { BlockchainLink, BlockchainSettings } from "../packages/coinlib-client";

// Example 2: Using the new worker-based BlockchainLink client
async function exampleBlockchainLinkUsage() {
	// Worker would be a separate file, for now using a mock
	const mockWorkerFactory = () => {
		// In practice, this would be a path to a worker file or Worker constructor
		return new Worker("./workers/blockbook-worker.js");
	};

	const settings: BlockchainSettings = {
		name: "Bitcoin",
		worker: mockWorkerFactory,
		server: ["https://btc1.trezor.io", "https://btc2.trezor.io"],
		timeout: 30000,
		pingTimeout: 10000,
		keepAlive: true,
		throttleBlockEvent: 500,
	};

	const blockchainLink = new BlockchainLink(settings);

	try {
		// Connect
		await blockchainLink.connect();

		// Listen for events
		blockchainLink.on("connected", () => {
			console.log("BlockchainLink connected");
		});

		blockchainLink.on("block", (blockInfo) => {
			console.log("New block:", blockInfo);
		});

		blockchainLink.on("notification", (notification) => {
			console.log("Transaction notification:", notification);
		});

		// Get server info
		const info = await blockchainLink.getInfo();
		console.log("Server info:", info);

		// Get account info
		const accountInfo = await blockchainLink.getAccountInfo({
			descriptor: "xpub6BosfCnifzxcFwrSzQiqu2DBVTshkCXacvNsWGYJVVhhawA7d4R5WSWGFNbi8Aw6ZRc1brxMyWMzG3DSSSSoekkudhUd9yLb6qx39T9nMdj",
			details: "txs",
			pageSize: 10,
		});
		console.log("Account info:", accountInfo);

		// Subscribe to account changes
		await blockchainLink.subscribe({
			type: "accounts",
			accounts: [
				{
					descriptor: "xpub6BosfCnifzxcFwrSzQiqu2DBVTshkCXacvNsWGYJVVhhawA7d4R5WSWGFNbi8Aw6ZRc1brxMyWMzG3DSSSSoekkudhUd9yLb6qx39T9nMdj",
				},
			],
		});

		// Subscribe to new blocks
		await blockchainLink.subscribe({ type: "block" });

		// Get transaction
		const tx = await blockchainLink.getTransaction({
			txid: "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b",
		});
		console.log("Transaction:", tx);

		// Estimate fees
		const feeEstimate = await blockchainLink.estimateFee({ blocks: [1, 3, 6] });
		console.log("Fee estimate:", feeEstimate);

		// Push transaction (example)
		// const txHash = await blockchainLink.pushTransaction({ hex: 'your-tx-hex' });

		// Disconnect
		await blockchainLink.disconnect();
		blockchainLink.dispose();
	} catch (error) {
		console.error("BlockchainLink error:", error);
	}
}

// Run examples (uncomment to test)
// exampleBlockbookUsage();
// exampleBlockchainLinkUsage();
// exampleEthereumUsage();

export { exampleBlockchainLinkUsage };
