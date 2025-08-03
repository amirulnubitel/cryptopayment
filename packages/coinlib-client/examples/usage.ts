// Example usage of the migrated blockchain client

import { BlockchainLink, WorkerFactory, type SupportedBlockchain } from "../index";

// Example 1: Using BlockchainLink with Bitcoin
export async function createBitcoinClient() {
	const bitcoinClient = new BlockchainLink({
		name: "Bitcoin",
		worker: () =>
			WorkerFactory.createWorker({
				type: "bitcoin",
				settings: {
					name: "Bitcoin",
					worker: "",
					server: ["wss://btc1.trezor.io/websocket"],
				},
			}),
		server: ["wss://btc1.trezor.io/websocket"],
		debug: true,
	});

	try {
		await bitcoinClient.connect();
		const info = await bitcoinClient.getInfo();
		console.log("Bitcoin network info:", info);

		// Get account info for a Bitcoin address
		const accountInfo = await bitcoinClient.getAccountInfo({
			descriptor: "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4",
			details: "basic",
		});
		console.log("Account info:", accountInfo);
	} catch (error) {
		console.error("Bitcoin client error:", error);
	} finally {
		bitcoinClient.dispose();
	}
}

// Example 2: Using BlockchainLink with Ethereum
export async function createEthereumClient() {
	const ethereumClient = new BlockchainLink({
		name: "Ethereum",
		worker: () =>
			WorkerFactory.createWorker({
				type: "ethereum",
				settings: {
					name: "Ethereum",
					worker: "",
					server: ["wss://eth1.trezor.io/websocket"],
				},
			}),
		server: ["wss://eth1.trezor.io/websocket"],
		debug: true,
	});

	try {
		await ethereumClient.connect();
		const info = await ethereumClient.getInfo();
		console.log("Ethereum network info:", info);
	} catch (error) {
		console.error("Ethereum client error:", error);
	} finally {
		ethereumClient.dispose();
	}
}

// Example 3: Multi-coin support function
export async function getSupportedCoins(): Promise<SupportedBlockchain[]> {
	return WorkerFactory.getSupportedBlockchains();
}

// Example 4: Dynamic worker creation based on coin symbol
export function createClientForCoin(coinSymbol: string, serverUrls: string[]) {
	const workerType = WorkerFactory.getWorkerTypeForCoin(coinSymbol);

	return new BlockchainLink({
		name: coinSymbol.toUpperCase(),
		worker: () =>
			WorkerFactory.createWorker({
				type: workerType,
				settings: {
					name: coinSymbol.toUpperCase(),
					worker: "",
					server: serverUrls,
				},
			}),
		server: serverUrls,
		debug: false,
	});
}

// Example 5: Subscribe to blockchain events
export async function subscribeToBlockUpdates() {
	const client = createClientForCoin("btc", ["wss://btc1.trezor.io/websocket"]);

	// Listen for new blocks
	client.on("block", (blockData) => {
		console.log("New block:", blockData);
	});

	// Listen for address notifications
	client.on("notification", (notificationData) => {
		console.log("Address notification:", notificationData);
	});

	try {
		await client.connect();

		// Subscribe to block updates
		await client.subscribe({
			type: "block",
		});

		// Subscribe to specific addresses
		await client.subscribe({
			type: "addresses",
			addresses: ["bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4"],
		});
	} catch (error) {
		console.error("Subscription error:", error);
		client.dispose();
	}

	return client;
}

// Export all examples
export const examples = {
	createBitcoinClient,
	createEthereumClient,
	getSupportedCoins,
	createClientForCoin,
	subscribeToBlockUpdates,
};
