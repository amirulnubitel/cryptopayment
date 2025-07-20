# CryptoPay SDK

A comprehensive TypeScript library for multi-cryptocurrency payments supporting Bitcoin, Ethereum, Ripple, Stellar, Tron, Litecoin, Bitcoin Cash, and Dogecoin.

## Features

-  **Multiple Cryptocurrencies**: Support for 8 major cryptocurrencies
-  **HD Wallet Support**: Hierarchical Deterministic wallet generation and management
-  **Multi-signature Support**: Advanced multi-signature transaction capabilities
-  **TypeScript**: Full TypeScript support with comprehensive type definitions
-  **Modular Architecture**: Each cryptocurrency is implemented as a separate package
-  **Network Support**: Both mainnet and testnet support for all currencies

## Supported Cryptocurrencies

-  **Bitcoin (BTC)** - `coinlib-bitcoin`
-  **Ethereum (ETH)** - `coinlib-ethereum`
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

## Package Structure

```
packages/
├── coinlib/                 # Main entry point and unified interface
├── coinlib-common/          # Shared utilities and types
├── coinlib-types/           # Common type definitions
├── ts-common/              # TypeScript utilities
├── coinlib-bitcoin/        # Bitcoin implementation
├── coinlib-ethereum/       # Ethereum implementation
├── coinlib-ripple/         # Ripple implementation
├── coinlib-stellar/        # Stellar implementation
├── coinlib-tron/           # Tron implementation
├── coinlib-litecoin/       # Litecoin implementation
├── coinlib-bitcoin-cash/   # Bitcoin Cash implementation
└── coinlib-doge/           # Dogecoin implementation
```

## REST API Endpoints

This library provides programmatic access to all cryptocurrency operations. You can build your own REST API or web application using the core library functions.

## Example Usage

```bash
# Example using the core library to create wallets and check balances
# See examples/ directory for complete implementation examples
```

## Dependencies

### Core Blockchain Libraries

## Dependencies

### Core Blockchain Libraries

-  `@ethereumjs/common` - Ethereum common utilities
-  `@ethereumjs/tx` - Ethereum transaction handling
-  `@stellar/stellar-sdk` - Stellar blockchain operations
-  `bitcoinjs-lib` - Bitcoin operations
-  `tronweb` - Tron blockchain operations
-  `ripple-lib` - Ripple blockchain operations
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

-  Node.js >= 14.0.0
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
