# @coinlib/client - Multi-Cryptocurrency Blockchain Client

A comprehensive blockchain client library supporting Bitcoin, Ethereum, Ripple, Stellar, Solana, Cardano, Tron, Litecoin, Bitcoin Cash, and Dogecoin. Migrated and enhanced from Trezor's blockchain-link with full multi-coin support.

## 🚀 Features

-  **Multi-Blockchain Support**: Bitcoin, Ethereum, Ripple, Stellar, Solana, Cardano, Tron, and more
-  **Unified API**: Single interface for all supported blockchains
-  **Real-time Events**: Subscribe to blocks, transactions, and fiat rate updates
-  **WebSocket Connections**: Persistent connections with automatic reconnection
-  **TypeScript**: Full type safety with comprehensive type definitions
-  **Modular Architecture**: Extensible worker-based design for easy blockchain addition
-  **Production Ready**: Error handling, state management, and debugging support

## 📦 Installation

```bash
npm install @coinlib/client
```

## 🔧 Quick Start

### Basic Usage

```typescript
import { BlockchainLink, WorkerFactory } from "@coinlib/client";

// Create a Bitcoin client
const bitcoin = new BlockchainLink({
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

// Connect and get network info
await bitcoin.connect();
const info = await bitcoin.getInfo();
console.log("Network info:", info);

// Get account information
const account = await bitcoin.getAccountInfo({
	descriptor: "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4",
	details: "txs",
});
console.log("Account:", account);

// Clean up
bitcoin.dispose();
```

### Multi-Coin Support

```typescript
import { createClientForCoin } from "@coinlib/client";

// Create clients for different cryptocurrencies
const clients = {
	bitcoin: createClientForCoin("BTC", ["wss://btc1.trezor.io/websocket"]),
	ethereum: createClientForCoin("ETH", ["wss://eth1.trezor.io/websocket"]),
	litecoin: createClientForCoin("LTC", ["wss://ltc1.trezor.io/websocket"]),
};

// Connect all clients
await Promise.all(Object.values(clients).map((client) => client.connect()));
```

### Real-time Subscriptions

```typescript
// Subscribe to blockchain events
bitcoin.on("block", (block) => {
	console.log("New block:", block.blockHeight, block.blockHash);
});

bitcoin.on("notification", (notification) => {
	console.log("Transaction notification:", notification.tx.txid);
});

// Subscribe to blocks and addresses
await bitcoin.subscribe({ type: "block" });
await bitcoin.subscribe({
	type: "addresses",
	addresses: ["bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4"],
});
```

## 🔗 Supported Blockchains

| Blockchain   | Symbol | Worker Type | Status         | WebSocket Support |
| ------------ | ------ | ----------- | -------------- | ----------------- |
| Bitcoin      | BTC    | Blockbook   | ✅ Complete    | ✅                |
| Bitcoin Cash | BCH    | Blockbook   | ✅ Complete    | ✅                |
| Litecoin     | LTC    | Blockbook   | ✅ Complete    | ✅                |
| Dogecoin     | DOGE   | Blockbook   | ✅ Complete    | ✅                |
| Ethereum     | ETH    | Blockbook   | ✅ Complete    | ✅                |
| Tron         | TRX    | Blockbook   | ✅ Complete    | ✅                |
| Ripple       | XRP    | Custom      | 🚧 In Progress | 🚧                |
| Stellar      | XLM    | Custom      | 🚧 In Progress | 🚧                |
| Solana       | SOL    | Custom      | 🚧 In Progress | 🚧                |
| Cardano      | ADA    | Blockfrost  | 🚧 In Progress | 🚧                |

## 📚 API Reference

### Core Methods

```typescript
// Connection management
await client.connect();
await client.disconnect();
client.dispose();

// Network information
const info = await client.getInfo();
const blockHash = await client.getBlockHash(height);
const block = await client.getBlock(hashOrHeight);

// Account operations
const account = await client.getAccountInfo(params);
const utxos = await client.getAccountUtxo(descriptor);
const history = await client.getAccountBalanceHistory(params);

// Transaction operations
const tx = await client.getTransaction(txid);
const hex = await client.getTransactionHex(txid);
const txid = await client.pushTransaction(hex);

// Fee estimation
const fees = await client.estimateFee(params);

// Fiat rates
const rates = await client.getCurrentFiatRates(params);
const historicalRates = await client.getFiatRatesForTimestamps(params);

// Subscriptions
await client.subscribe(subscriptionParams);
await client.unsubscribe(subscriptionParams);
```

### Worker Factory

```typescript
import { WorkerFactory } from "@coinlib/client";

// Get supported blockchains
const supported = WorkerFactory.getSupportedBlockchains();

// Get worker type for a coin
const workerType = WorkerFactory.getWorkerTypeForCoin("BTC");

// Create worker
const worker = WorkerFactory.createWorker({
	type: "bitcoin",
	settings: {
		/* ... */
	},
});
```

### Event System

```typescript
// Available events
client.on("connected", () => console.log("Connected"));
client.on("disconnected", () => console.log("Disconnected"));
client.on("block", (block) => console.log("New block"));
client.on("notification", (tx) => console.log("New transaction"));
client.on("fiatRates", (rates) => console.log("Rate update"));
```

## 🛠️ Advanced Usage

### Custom Worker Configuration

```typescript
import { BlockbookWorker, BaseWorker } from "@coinlib/client";

// Extend existing worker
class CustomBitcoinWorker extends BlockbookWorker {
	// Custom implementation
}

// Use custom worker
const client = new BlockchainLink({
	name: "Custom Bitcoin",
	worker: () => new CustomBitcoinWorker(),
	server: ["wss://custom-server/websocket"],
});
```

### Error Handling

```typescript
import { CustomError } from "@coinlib/client";

try {
	await client.connect();
} catch (error) {
	if (error instanceof CustomError) {
		console.error("Blockchain error:", error.code, error.message);
	}
}
```

### TypeScript Integration

```typescript
import type { AccountInfo, Transaction, ServerInfo, BlockchainSettings } from "@coinlib/client";

function processAccount(account: AccountInfo) {
	// Fully typed account processing
}
```

## 🧪 Development

### Project Structure

```
packages/coinlib-client/
├── BlockchainLink.ts       # Main client class
├── types/                  # TypeScript definitions
├── workers/               # Blockchain-specific workers
├── utils/                 # Utility functions
└── examples/             # Usage examples
```

### Building

```bash
npm run build              # Build the library
npm run build:watch        # Watch mode
npm test                   # Run tests
npm run lint               # Lint code
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Implement your changes
4. Add tests and documentation
5. Submit a pull request

### Adding New Blockchain Support

1. Create worker in `workers/[blockchain]/`
2. Implement `BaseWorker` interface
3. Add blockchain type to `WorkerFactory`
4. Update type definitions
5. Add tests and examples

## 📄 License

MIT License - see LICENSE file for details.

## 🙏 Acknowledgments

-  **Trezor Team**: Original blockchain-link implementation
-  **Coinlib SDK**: Multi-cryptocurrency payment library foundation
-  **Community**: Contributors and feedback providers

---

**Note**: This library is in active development. Stub implementations for Ripple, Stellar, Solana, and Cardano will be completed in future releases. Bitcoin, Ethereum, and other Blockbook-supported chains are production-ready.
