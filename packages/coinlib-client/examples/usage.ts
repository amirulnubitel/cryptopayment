// Example usage of the coinlib-client blockchain library
// This file demonstrates how to use the BlockchainLink client for various cryptocurrencies

import { BlockchainLink, WorkerFactory, type SupportedBlockchain, type BlockchainSettings, type ServerInfo, type AccountInfo, type Transaction, type Utxo, CustomError } from "../index";

// Configuration for different networks
const NETWORK_CONFIGS = {
	bitcoin: {
		mainnet: ["wss://btc1.trezor.io/websocket", "wss://btc2.trezor.io/websocket"] as string[],
		testnet: ["wss://btc-testnet.trezor.io/websocket"] as string[],
	},
	ethereum: {
		mainnet: ["wss://eth1.trezor.io/websocket", "wss://eth2.trezor.io/websocket"] as string[],
		testnet: ["wss://eth-goerli.trezor.io/websocket"] as string[],
	},
	litecoin: {
		mainnet: ["wss://ltc1.trezor.io/websocket"] as string[],
		testnet: ["wss://ltc-testnet.trezor.io/websocket"] as string[],
	},
	bitcoinCash: {
		mainnet: ["wss://bch1.trezor.io/websocket"] as string[],
		testnet: ["wss://bch-testnet.trezor.io/websocket"] as string[],
	},
	dogecoin: {
		mainnet: ["wss://doge1.trezor.io/websocket"] as string[],
		testnet: ["wss://doge-testnet.trezor.io/websocket"] as string[],
	},
} as const;

/**
 * Example 1: Create a Bitcoin client with proper error handling and lifecycle management
 */
export async function createBitcoinClient(testnet = false): Promise<BlockchainLink> {
	const servers = testnet ? NETWORK_CONFIGS.bitcoin.testnet : NETWORK_CONFIGS.bitcoin.mainnet;

	const bitcoinClient = new BlockchainLink({
		name: testnet ? "Bitcoin Testnet" : "Bitcoin",
		worker: () =>
			WorkerFactory.createWorker({
				type: "bitcoin",
				settings: {
					name: testnet ? "Bitcoin Testnet" : "Bitcoin",
					worker: "",
					server: servers,
					timeout: 30000,
					pingTimeout: 50000,
					keepAlive: true,
					debug: true,
				},
			}),
		server: servers,
		debug: true,
		timeout: 30000,
		pingTimeout: 50000,
		keepAlive: true,
	});

	try {
		console.log("Connecting to Bitcoin network...");
		await bitcoinClient.connect();

		const info: ServerInfo = await bitcoinClient.getInfo();
		console.log("Bitcoin network info:", {
			name: info.name,
			network: info.network,
			blockHeight: info.blockHeight,
			blockHash: info.blockHash,
			testnet: info.testnet,
		});

		return bitcoinClient;
	} catch (error) {
		console.error("Failed to create Bitcoin client:", error);
		bitcoinClient.dispose();
		throw error;
	}
}

/**
 * Example 2: Get account information for Bitcoin addresses/descriptors
 */
export async function getBitcoinAccountInfo(client: BlockchainLink, descriptor: string): Promise<AccountInfo> {
	try {
		console.log(`Getting account info for: ${descriptor}`);

		const accountInfo = await client.getAccountInfo({
			descriptor,
			details: "txs", // Include transaction history
			page: 1,
			pageSize: 10,
		});

		console.log("Account Details:", {
			descriptor: accountInfo.descriptor,
			balance: accountInfo.balance,
			totalReceived: accountInfo.history?.total || 0,
			transactions: accountInfo.history?.transactions?.length || 0,
			empty: accountInfo.empty,
		});

		return accountInfo;
	} catch (error) {
		console.error("Failed to get account info:", error);
		throw error;
	}
}

/**
 * Example 3: Get UTXOs for an account
 */
export async function getBitcoinUtxos(client: BlockchainLink, descriptor: string): Promise<Utxo[]> {
	try {
		console.log(`Getting UTXOs for: ${descriptor}`);

		const utxos = await client.getAccountUtxo(descriptor);

		console.log(`Found ${utxos.length} UTXOs:`);
		utxos.forEach((utxo, index) => {
			console.log(`  UTXO ${index + 1}:`, {
				txid: utxo.txid,
				vout: utxo.vout,
				amount: utxo.amount,
				confirmations: utxo.confirmations,
				address: utxo.address,
			});
		});

		return utxos;
	} catch (error) {
		console.error("Failed to get UTXOs:", error);
		throw error;
	}
}

/**
 * Example 4: Create Ethereum client
 */
/**
 * Example 4: Create Ethereum client
 */
export async function createEthereumClient(testnet = false): Promise<BlockchainLink> {
	const servers = testnet ? NETWORK_CONFIGS.ethereum.testnet : NETWORK_CONFIGS.ethereum.mainnet;

	const ethereumClient = new BlockchainLink({
		name: testnet ? "Ethereum Goerli" : "Ethereum",
		worker: () =>
			WorkerFactory.createWorker({
				type: "ethereum",
				settings: {
					name: testnet ? "Ethereum Goerli" : "Ethereum",
					worker: "",
					server: servers,
					timeout: 30000,
					pingTimeout: 50000,
					keepAlive: true,
				},
			}),
		server: servers,
		debug: true,
		timeout: 30000,
	});

	try {
		console.log("Connecting to Ethereum network...");
		await ethereumClient.connect();

		const info = await ethereumClient.getInfo();
		console.log("Ethereum network info:", {
			name: info.name,
			network: info.network,
			blockHeight: info.blockHeight,
			testnet: info.testnet,
		});

		return ethereumClient;
	} catch (error) {
		console.error("Failed to create Ethereum client:", error);
		ethereumClient.dispose();
		throw error;
	}
}

/**
 * Example 5: Get transaction details
 */
export async function getTransactionDetails(client: BlockchainLink, txid: string): Promise<Transaction> {
	try {
		console.log(`Getting transaction details for: ${txid}`);

		const transaction = await client.getTransaction(txid);

		console.log("Transaction Details:", {
			txid: transaction.txid,
			blockHeight: transaction.blockHeight,
			blockTime: transaction.blockTime,
			amount: transaction.amount,
			fee: transaction.fee,
			type: transaction.type,
			targets: transaction.targets?.length || 0,
		});

		return transaction;
	} catch (error) {
		console.error("Failed to get transaction details:", error);
		throw error;
	}
}

/**
 * Example 6: Estimate transaction fees
 */
export async function estimateTransactionFee(client: BlockchainLink, options: { blocks?: number[]; specific?: { conservative?: boolean; txsize?: number } } = {}): Promise<any> {
	try {
		console.log("Estimating transaction fees...");

		const feeEstimate = await client.estimateFee({
			blocks: options.blocks || [1, 3, 6],
			...options.specific,
		});

		console.log("Fee estimates:", feeEstimate);
		return feeEstimate;
	} catch (error) {
		console.error("Failed to estimate fees:", error);
		throw error;
	}
}

/**
 * Example 7: Subscribe to blockchain events with proper event handling
 */
export async function subscribeToBlockchainEvents(client: BlockchainLink): Promise<void> {
	try {
		// Set up event listeners before subscribing
		client.on("block", (blockData: any) => {
			console.log("🔗 New block received:", {
				height: blockData?.blockHeight || blockData?.height,
				hash: blockData?.blockHash || blockData?.hash,
			});
		});

		client.on("notification", (notificationData: any) => {
			console.log("📧 Address notification:", {
				type: notificationData?.type,
				descriptor: notificationData?.payload?.descriptor,
				txid: notificationData?.payload?.tx?.txid,
			});
		});

		client.on("mempool", (mempoolData: any) => {
			console.log("💰 Mempool transaction:", mempoolData);
		});

		client.on("fiatRates", (ratesData: any) => {
			console.log("💱 Fiat rates update:", ratesData);
		});

		client.on("error", (error: any) => {
			console.error("❌ Client error:", error);
		});

		client.on("disconnected", () => {
			console.log("🔌 Client disconnected");
		});

		// Subscribe to block updates
		await client.subscribe({ type: "block" });
		console.log("✅ Subscribed to block updates");

		// Subscribe to fiat rates (optional)
		await client.subscribe({
			type: "fiatRates",
			currency: "usd",
		});
		console.log("✅ Subscribed to fiat rate updates");
	} catch (error) {
		console.error("Failed to subscribe to events:", error);
		throw error;
	}
}

/**
 * Example 8: Subscribe to specific addresses for notifications
 */
export async function subscribeToAddresses(client: BlockchainLink, addresses: string[]): Promise<void> {
	try {
		console.log(`Subscribing to ${addresses.length} addresses...`);

		await client.subscribe({
			type: "addresses",
			addresses,
		});

		console.log("✅ Successfully subscribed to addresses:", addresses);
	} catch (error) {
		console.error("Failed to subscribe to addresses:", error);
		throw error;
	}
}

/**
 * Example 9: Multi-coin client factory with proper configuration
 */
export function createMultiCoinClient(coinSymbol: string, serverUrls: string[], options: { testnet?: boolean; debug?: boolean } = {}): BlockchainLink {
	const { testnet = false, debug = false } = options;
	const workerType = WorkerFactory.getWorkerTypeForCoin(coinSymbol);
	const name = `${coinSymbol.toUpperCase()}${testnet ? " Testnet" : ""}`;

	return new BlockchainLink({
		name,
		worker: () =>
			WorkerFactory.createWorker({
				type: workerType,
				settings: {
					name,
					worker: "",
					server: serverUrls,
					timeout: 30000,
					pingTimeout: 50000,
					keepAlive: true,
					debug,
				},
			}),
		server: serverUrls,
		debug,
		timeout: 30000,
		pingTimeout: 50000,
		keepAlive: true,
	});
}

/**
 * Example 10: Complete workflow demonstration
 */
export async function completeBlockchainWorkflow(): Promise<void> {
	let client: BlockchainLink | null = null;

	try {
		// 1. Create and connect to Bitcoin client
		console.log("\n=== Step 1: Creating Bitcoin Client ===");
		client = await createBitcoinClient(false); // mainnet

		// 2. Subscribe to events
		console.log("\n=== Step 2: Setting up Event Subscriptions ===");
		await subscribeToBlockchainEvents(client);

		// 3. Get account information
		console.log("\n=== Step 3: Getting Account Information ===");
		const sampleDescriptor = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4"; // Example P2WPKH address
		const accountInfo = await getBitcoinAccountInfo(client, sampleDescriptor);

		// 4. Get UTXOs if account is not empty
		if (!accountInfo.empty) {
			console.log("\n=== Step 4: Getting UTXOs ===");
			await getBitcoinUtxos(client, sampleDescriptor);
		}

		// 5. Estimate fees
		console.log("\n=== Step 5: Estimating Transaction Fees ===");
		await estimateTransactionFee(client, {
			blocks: [1, 3, 6],
			specific: { conservative: true },
		});

		// 6. Subscribe to specific addresses
		console.log("\n=== Step 6: Subscribing to Address Notifications ===");
		await subscribeToAddresses(client, [sampleDescriptor]);

		console.log("\n✅ Blockchain workflow completed successfully!");
		console.log("🔄 Client is now actively listening for events...");

		// Keep the connection alive for demonstration
		// In a real application, you would keep this running or properly dispose when done
	} catch (error) {
		console.error("\n❌ Blockchain workflow failed:", error);
		if (error instanceof CustomError) {
			console.error("Error code:", error.code);
			console.error("Error message:", error.message);
		}
	} finally {
		// Note: In a real application, you might want to keep the client running
		// client?.dispose();
	}
}

/**
 * Example 11: Get supported blockchain list
 */
export async function getSupportedCoins(): Promise<SupportedBlockchain[]> {
	const supportedCoins = WorkerFactory.getSupportedBlockchains();
	console.log("Supported blockchains:", supportedCoins);
	return supportedCoins;
}

/**
 * Example 12: Proper error handling and cleanup
 */
export async function safeClientOperation<T>(clientFactory: () => Promise<BlockchainLink>, operation: (client: BlockchainLink) => Promise<T>, cleanup?: (client: BlockchainLink) => Promise<void>): Promise<T> {
	let client: BlockchainLink | null = null;

	try {
		client = await clientFactory();
		const result = await operation(client);

		// Optional cleanup before returning
		if (cleanup) {
			await cleanup(client);
		}

		return result;
	} catch (error) {
		console.error("Safe client operation failed:", error);
		throw error;
	} finally {
		// Always dispose the client unless explicitly kept alive
		if (client && !cleanup) {
			client.dispose();
		}
	}
}

/**
 * Example 13: Test Bitcoin connection specifically
 */
export async function testBitcoinConnection(): Promise<void> {
	console.log("Testing Bitcoin connection...");

	try {
		// Test with the multi-coin client factory
		const client = createMultiCoinClient("btc", ["wss://btc1.trezor.io/websocket"], { debug: true });

		console.log("Connecting to Bitcoin...");
		await client.connect();

		console.log("Getting server info...");
		const info = await client.getInfo();

		console.log("Bitcoin network info:", {
			name: info.name,
			shortcut: info.shortcut,
			network: info.network,
			blockHeight: info.blockHeight,
			blockHash: info.blockHash,
			testnet: info.testnet,
			version: info.version,
		});

		// Test account info with a known address
		const testAddress = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";
		console.log(`Testing account info for: ${testAddress}`);

		const accountInfo = await client.getAccountInfo({
			descriptor: testAddress,
			details: "basic",
		});

		console.log("Account info:", {
			descriptor: accountInfo.descriptor,
			balance: accountInfo.balance,
			empty: accountInfo.empty,
		});

		client.dispose();
		console.log("✅ Bitcoin test completed successfully!");
	} catch (error) {
		console.error("❌ Bitcoin test failed:", error);
		if (error instanceof CustomError) {
			console.error("Error code:", error.code);
			console.error("Error message:", error.message);
		}
		throw error;
	}
}

// Export all examples for easy access
export const examples = {
	// Basic clients
	createBitcoinClient,
	createEthereumClient,
	createMultiCoinClient,

	// Account operations
	getBitcoinAccountInfo,
	getBitcoinUtxos,
	getTransactionDetails,
	estimateTransactionFee,

	// Event handling
	subscribeToBlockchainEvents,
	subscribeToAddresses,

	// Utilities
	getSupportedCoins,
	safeClientOperation,
	completeBlockchainWorkflow,
	testBitcoinConnection,

	// Network configurations
	NETWORK_CONFIGS,
};

// Example usage patterns
export const usagePatterns = {
	/**
	 * Quick start pattern - connect and get basic info
	 */
	async quickStart(coinSymbol: string, serverUrls: string[]) {
		return safeClientOperation(
			() => {
				const client = createMultiCoinClient(coinSymbol, serverUrls, { debug: true });
				return client.connect().then(() => client);
			},
			async (client) => {
				const info = await client.getInfo();
				console.log(`${coinSymbol.toUpperCase()} network info:`, info);
				return info;
			}
		);
	},

	/**
	 * Monitoring pattern - set up long-running monitoring
	 */
	async startMonitoring(coinSymbol: string, serverUrls: string[], addresses: string[]) {
		const client = createMultiCoinClient(coinSymbol, serverUrls, { debug: true });
		await client.connect();
		await subscribeToBlockchainEvents(client);
		await subscribeToAddresses(client, addresses);
		return client; // Keep client alive for monitoring
	},

	/**
	 * Batch operations pattern
	 */
	async batchOperations(client: BlockchainLink, descriptors: string[]) {
		const results = await Promise.allSettled(
			descriptors.map(async (descriptor) => {
				const accountInfo = await getBitcoinAccountInfo(client, descriptor);
				const utxos = accountInfo.empty ? [] : await getBitcoinUtxos(client, descriptor);
				return { descriptor, accountInfo, utxos };
			})
		);

		return results.map((result, index) => ({
			descriptor: descriptors[index],
			success: result.status === "fulfilled",
			data: result.status === "fulfilled" ? result.value : null,
			error: result.status === "rejected" ? result.reason : null,
		}));
	},
};

// Example usage patterns for demonstration (commented out to avoid execution during import)

// Quick start pattern

// // Monitoring pattern
// const client = await usagePatterns.startMonitoring("btc", servers, addresses);

// // Batch operations pattern
// const results = await usagePatterns.batchOperations(client, descriptors);

// // Safe operations pattern
// const result = await safeClientOperation(clientFactory, operation, cleanup);

export default examples;

await usagePatterns.quickStart("btc", ["https://btc1.trezor.io"]);
