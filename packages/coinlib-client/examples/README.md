# Coinlib-Client Usage Examples

This directory contains comprehensive examples demonstrating how to use the coinlib-client library for blockchain interactions across multiple cryptocurrencies.

## 📁 Files

-  **`usage.ts`** - Complete usage examples with proper error handling, type safety, and best practices
-  **`blockchain-client-usage.ts`** - Basic blockchain client usage examples
-  **`coinlib-integration.ts`** - Advanced integration patterns
-  **`payment-notification-integration.ts`** - Payment and notification handling examples

## 🚀 Quick Start

### Basic Bitcoin Client

```typescript
import { createBitcoinClient, getBitcoinAccountInfo } from "./usage";

async function quickExample() {
	// Create and connect to Bitcoin mainnet
	const client = await createBitcoinClient(false);

	// Get account information
	const accountInfo = await getBitcoinAccountInfo(client, "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4");

	console.log("Account balance:", accountInfo.balance);

	// Always dispose when done
	client.dispose();
}
```

### Multi-Coin Support

```typescript
import { createMultiCoinClient, getSupportedCoins } from "./usage";

async function multiCoinExample() {
	// Get list of supported blockchains
	const supported = await getSupportedCoins();
	console.log("Supported coins:", supported);

	// Create clients for different coins
	const btcClient = createMultiCoinClient("btc", ["wss://btc1.trezor.io/websocket"]);
	const ethClient = createMultiCoinClient("eth", ["wss://eth1.trezor.io/websocket"]);
	const ltcClient = createMultiCoinClient("ltc", ["wss://ltc1.trezor.io/websocket"]);

	// Connect and use...
	await btcClient.connect();
	const btcInfo = await btcClient.getInfo();
	console.log("Bitcoin info:", btcInfo);
}
```

## 📋 Available Examples

### 1. Client Creation

| Function                  | Description                                     | Coin |
| ------------------------- | ----------------------------------------------- | ---- |
| `createBitcoinClient()`   | Create Bitcoin client with full configuration   | BTC  |
| `createEthereumClient()`  | Create Ethereum client with testnet support     | ETH  |
| `createMultiCoinClient()` | Universal client factory for any supported coin | All  |

### 2. Account Operations

| Function                   | Description                                    | Returns       |
| -------------------------- | ---------------------------------------------- | ------------- |
| `getBitcoinAccountInfo()`  | Get account balance, transactions, etc.        | `AccountInfo` |
| `getBitcoinUtxos()`        | Get unspent transaction outputs                | `Utxo[]`      |
| `getTransactionDetails()`  | Get detailed transaction information           | `Transaction` |
| `estimateTransactionFee()` | Estimate fees for different confirmation times | `FeeEstimate` |

### 3. Event Handling

| Function                        | Description                             | Events                                          |
| ------------------------------- | --------------------------------------- | ----------------------------------------------- |
| `subscribeToBlockchainEvents()` | Set up all event listeners              | `block`, `notification`, `mempool`, `fiatRates` |
| `subscribeToAddresses()`        | Monitor specific addresses for activity | `notification`                                  |

### 4. Advanced Patterns

| Function                          | Description                           | Use Case              |
| --------------------------------- | ------------------------------------- | --------------------- |
| `completeBlockchainWorkflow()`    | Full demonstration workflow           | Learning/Testing      |
| `safeClientOperation()`           | Error handling wrapper with cleanup   | Production            |
| `usagePatterns.quickStart()`      | Minimal setup pattern                 | Quick testing         |
| `usagePatterns.startMonitoring()` | Long-running monitoring setup         | Production monitoring |
| `usagePatterns.batchOperations()` | Process multiple accounts efficiently | Bulk operations       |

## 🔧 Configuration

### Network Configurations

The examples include pre-configured endpoints for different networks:

```typescript
const NETWORK_CONFIGS = {
	bitcoin: {
		mainnet: ["wss://btc1.trezor.io/websocket", "wss://btc2.trezor.io/websocket"],
		testnet: ["wss://btc-testnet.trezor.io/websocket"],
	},
	ethereum: {
		mainnet: ["wss://eth1.trezor.io/websocket", "wss://eth2.trezor.io/websocket"],
		testnet: ["wss://eth-goerli.trezor.io/websocket"],
	},
	// ... more networks
};
```

### Client Configuration Options

```typescript
{
  name: "Bitcoin",                    // Display name
  server: ["wss://..."],             // WebSocket endpoints
  timeout: 30000,                    // Connection timeout (ms)
  pingTimeout: 50000,                // Ping interval (ms)
  keepAlive: true,                   // Keep connection alive
  debug: true,                       // Enable debug logging
}
```

## 📡 Event Handling

### Available Events

| Event          | Trigger             | Data                              |
| -------------- | ------------------- | --------------------------------- |
| `block`        | New block found     | `{ blockHeight, blockHash }`      |
| `notification` | Address activity    | `{ descriptor, tx }`              |
| `mempool`      | Mempool transaction | Transaction data                  |
| `fiatRates`    | Fiat rate update    | `{ rates: { [currency]: rate } }` |
| `error`        | Client error        | Error object                      |
| `disconnected` | Connection lost     | Boolean                           |

### Event Subscription Example

```typescript
// Set up event listeners
client.on("block", (data) => {
	console.log("New block:", data.height);
});

client.on("notification", (data) => {
	console.log("Transaction for address:", data.payload.descriptor);
});

// Subscribe to events
await client.subscribe({ type: "block" });
await client.subscribe({
	type: "addresses",
	addresses: ["address1", "address2"],
});
```

## 🛡️ Error Handling

### Safe Operation Pattern

```typescript
import { safeClientOperation, createBitcoinClient } from "./usage";

const result = await safeClientOperation(
	() => createBitcoinClient(false), // Client factory
	async (client) => {
		// Operation
		return await client.getInfo();
	},
	async (client) => {
		// Optional cleanup
		// Custom cleanup logic
	}
);
```

### Custom Error Handling

```typescript
try {
	const client = await createBitcoinClient();
	// ... operations
} catch (error) {
	if (error instanceof CustomError) {
		console.error("Blockchain error:", error.code, error.message);
	} else {
		console.error("Unexpected error:", error);
	}
}
```

## 🔄 Supported Blockchains

| Blockchain   | Symbol | Worker Type    | Status          |
| ------------ | ------ | -------------- | --------------- |
| Bitcoin      | BTC    | `bitcoin`      | ✅ Full support |
| Bitcoin Cash | BCH    | `bitcoin-cash` | ✅ Full support |
| Litecoin     | LTC    | `litecoin`     | ✅ Full support |
| Dogecoin     | DOGE   | `dogecoin`     | ✅ Full support |
| Ethereum     | ETH    | `ethereum`     | ✅ Full support |
| Ripple       | XRP    | `ripple`       | ✅ Full support |
| Stellar      | XLM    | `stellar`      | ✅ Full support |
| Solana       | SOL    | `solana`       | ✅ Full support |
| Cardano      | ADA    | `cardano`      | ✅ Full support |
| Tron         | TRX    | `tron`         | ✅ Full support |

## 📝 Best Practices

### 1. Always Dispose Clients

```typescript
const client = await createBitcoinClient();
try {
	// Use client...
} finally {
	client.dispose(); // Always cleanup
}
```

### 2. Use Proper Error Handling

```typescript
try {
	const result = await client.someOperation();
} catch (error) {
	if (error instanceof CustomError) {
		// Handle specific blockchain errors
	} else {
		// Handle unexpected errors
	}
}
```

### 3. Set Up Event Listeners Before Subscribing

```typescript
// ✅ Correct order
client.on("notification", handleNotification);
await client.subscribe({ type: "addresses", addresses });

// ❌ Wrong order - might miss events
await client.subscribe({ type: "addresses", addresses });
client.on("notification", handleNotification);
```

### 4. Use Configuration Objects

```typescript
// ✅ Good - configurable
const client = createMultiCoinClient("btc", servers, {
	testnet: true,
	debug: process.env.NODE_ENV === "development",
});

// ❌ Less flexible
const client = createBitcoinClient();
```

## 🔍 Troubleshooting

### Common Issues

1. **Connection Timeout**

   ```typescript
   // Increase timeout for slow networks
   const client = new BlockchainLink({
   	timeout: 60000, // 60 seconds
   	// ...
   });
   ```

2. **WebSocket Connection Failed**

   ```typescript
   // Try multiple servers
   const servers = ["wss://primary.server.com/websocket", "wss://backup.server.com/websocket"];
   ```

3. **Event Not Received**
   ```typescript
   // Ensure subscription is successful
   const result = await client.subscribe({ type: "block" });
   console.log("Subscribed:", result.subscribed);
   ```

### Debug Mode

Enable debug mode to see detailed logs:

```typescript
const client = new BlockchainLink({
	debug: true, // Enable debug logging
	// ...
});
```

## 📚 Additional Resources

-  [API Documentation](../README.md)
-  [Type Definitions](../types/)
-  [Worker Documentation](../workers/)
-  [Integration Examples](./coinlib-integration.ts)

## 🤝 Contributing

When adding new examples:

1. Follow the existing pattern
2. Include proper TypeScript types
3. Add comprehensive error handling
4. Document the example in this README
5. Test with multiple networks if applicable

## 📄 License

This project is licensed under the same terms as the main coinlib-client package.
