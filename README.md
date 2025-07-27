# Coinlib SDK

A comprehensive TypeScript library for multi-cryptocurrency payments supporting Bitcoin, Ethereum, Ripple, Stellar, Tron, Litecoin, Bitcoin Cash, Dogecoin and ERC20 tokens

## Features

-  **Multiple Cryptocurrencies**: Support for 8 major cryptocurrencies plus ERC20 tokens
-  **ERC20 Token Support**: Full support for ERC20 tokens on the Ethereum network
-  **HD Wallet Support**: Hierarchical Deterministic wallet generation and management
-  **Multi-signature Support**: Advanced multi-signature transaction capabilities
-  **TypeScript**: Full TypeScript support with comprehensive type definitions
-  **Modular Architecture**: Each cryptocurrency is implemented as a separate package
-  **Network Support**: Both mainnet and testnet support for all currencies

## Supported Cryptocurrencies

-  **Bitcoin (BTC)** - `coinlib-bitcoin`
-  **Ethereum (ETH)** - `coinlib-ethereum`
-  **ERC20 Tokens** - `coinlib-ethereum` (USDT, USDC, DAI, and other ERC20 tokens)
-  **Ripple (XRP)** - `coinlib-ripple`
-  **Stellar (XLM)** - `coinlib-stellar`
-  **Tron (TRX)** - `coinlib-tron`
-  **Litecoin (LTC)** - `coinlib-litecoin`
-  **Bitcoin Cash (BCH)** - `coinlib-bitcoin-cash`
-  **Dogecoin (DOGE)** - `coinlib-doge`

## Installation

```bash
npm install coinlib-sdk
```

## Quick Start

### Core Library Usage

```typescript
import { CoinPayments } from "coinlib-sdk";

// Initialize with a seed phrase or configuration
const payments = new CoinPayments({
	seed: "your mnemonic seed phrase here",
	network: "mainnet", // or 'testnet'
});

// Get a Bitcoin payment interface
const btc = payments.forNetwork("BTC");

// Generate an address
const address = await btc.getPayport(0);
console.log("Bitcoin address:", address.address);

// Check balance
const balance = await btc.getBalance(address);
console.log("Balance:", balance);
```

### ERC20 Token Usage

```typescript
import { CoinPayments } from "coinlib-sdk";

// Initialize with configuration
const payments = new CoinPayments({
	seed: "your mnemonic seed phrase here",
	network: "mainnet",
});

// Get Ethereum payment interface for ERC20 tokens
const eth = payments.forNetwork("ETH");

// For ERC20 tokens, specify the token contract address
const usdtContractAddress = "0xdAC17F958D2ee523a2206206994597C13D831ec7"; // USDT contract

// Generate an Ethereum address (same for ETH and ERC20 tokens)
const address = await eth.getPayport(0);
console.log("Ethereum address:", address.address);

// Check ERC20 token balance
const usdtBalance = await eth.getBalance(address, { tokenAddress: usdtContractAddress });
console.log("USDT Balance:", usdtBalance);

// Send ERC20 tokens
const usdtTransaction = await eth.createTransaction({
	from: address,
	to: "0x742d35Cc6634C0532925a3b8D1FC9Fa9e0F2b32e",
	amount: "100.00", // 100 USDT
	tokenAddress: usdtContractAddress,
});
```

## Package Structure

```
packages/
├── coinlib/                 # Main entry point and unified interface
├── coinlib-common/          # Shared utilities and types
├── coinlib-types/           # Common type definitions
├── ts-common/              # TypeScript utilities
├── coinlib-bitcoin/        # Bitcoin implementation
├── coinlib-ethereum/       # Ethereum implementation (includes ERC20 support)
├── coinlib-ripple/         # Ripple implementation
├── coinlib-stellar/        # Stellar implementation
├── coinlib-tron/           # Tron implementation
├── coinlib-litecoin/       # Litecoin implementation
├── coinlib-bitcoin-cash/   # Bitcoin Cash implementation
└── coinlib-doge/           # Dogecoin implementation
```

### Core Blockchain Libraries

-  `@ethereumjs/common` - Ethereum common utilities
-  `@ethereumjs/tx` - Ethereum transaction handling
-  `@stellar/stellar-sdk` - Stellar blockchain operations
-  `bitcoinjs-lib` - Bitcoin operations
-  `tronweb` - Tron blockchain operations
-  `xrpl` - Ripple blockchain operations
-  `web3` - Ethereum web3 utilities

### Cryptographic Libraries

-  `bchaddrjs` - Bitcoin Cash address utilities
-  `elliptic` - Elliptic curve cryptography
-  `js-sha3` - SHA-3 hashing functions
-  `base-x` - Base encoding/decoding
-  `bip32` - HD wallet key derivation
-  `bip39` - Mnemonic seed phrases

### Utility Libraries

-  `lodash` - JavaScript utility functions
-  `bignumber.js` - Arbitrary precision arithmetic
-  `io-ts` - Runtime type checking
-  `fp-ts` - Functional programming utilities
-  `node-fetch` - HTTP client
-  `promise-retry` - Promise retry utilities

## Development

### Prerequisites

-  Node.js >= 22.0.0
-  npm or yarn

### Setup

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Run tests
npm test

# Watch mode for development
npm run dev
```

### Available Scripts

-  `npm run build` - Build all packages
-  `npm run build:watch` - Build in watch mode
-  `npm run test` - Run tests
-  `npm run test:watch` - Run tests in watch mode
-  `npm run lint` - Lint TypeScript files
-  `npm run lint:fix` - Fix linting issues
-  `npm run clean` - Clean build artifacts

## Architecture

The library follows a modular architecture where:

1. **coinlib** - Main package providing unified interface
2. **coinlib-common** - Shared utilities, types, and base classes
3. **coinlib-{currency}** - Currency-specific implementations
4. **ts-common** - TypeScript utilities and helpers

Each currency package implements the same interface patterns:

-  **Payments** - Transaction creation and broadcasting
-  **Utils** - Address validation and utility functions
-  **Balance Monitor** - Balance tracking and notifications
-  **Factory** - Payment instance creation

### ERC20 Token Support

ERC20 tokens are supported through the `coinlib-ethereum` package. The library can:

-  **Token Transfers** - Send and receive any ERC20 token
-  **Balance Queries** - Check token balances for any ERC20 contract
-  **Transaction History** - Track ERC20 token transactions
-  **Gas Estimation** - Automatically estimate gas fees for token transfers
-  **Contract Interaction** - Direct interaction with ERC20 smart contracts

## API Response Format

All API responses follow a consistent format:

```typescript
{
  "success": boolean,
  "data"?: any,
  "error"?: string,
  "message"?: string,
  "timestamp": string
}
```

### Success Response Example

```json
{
	"success": true,
	"data": {
		"address": "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx",
		"balance": "1.50000000"
	},
	"timestamp": "2025-07-17T10:30:00.000Z"
}
```

### Error Response Example

```json
{
	"success": false,
	"error": "Invalid address format",
	"timestamp": "2025-07-17T10:30:00.000Z"
}
```

## Type Safety

The library is built with TypeScript and uses `io-ts` for runtime type validation, ensuring type safety both at compile time and runtime.

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## Support

For issues and questions, please use the GitHub issue tracker.
