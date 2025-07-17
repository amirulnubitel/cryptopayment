# CryptoPay SDK

A comprehensive TypeScript library for multi-cryptocurrency payments supporting Bitcoin, Ethereum, Ripple, Stellar, Tron, Litecoin, Bitcoin Cash, and Dogecoin with Express.js REST API server.

## Features

-  **Multiple Cryptocurrencies**: Support for 8 major cryptocurrencies
-  **HD Wallet Support**: Hierarchical Deterministic wallet generation and management
-  **Multi-signature Support**: Advanced multi-signature transaction capabilities
-  **REST API Server**: Ready-to-use Express.js server with RESTful endpoints
-  **TypeScript**: Full TypeScript support with comprehensive type definitions
-  **Modular Architecture**: Each cryptocurrency is implemented as a separate package
-  **Network Support**: Both mainnet and testnet support for all currencies
-  **Security Features**: Built-in security middleware, rate limiting, and input validation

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
npm install cryptopay-sdk
```

### Express.js Server Module

```bash
# The Express.js module is included with the main package
# Import it separately when needed
```

## Quick Start

### Core Library Usage

```typescript
import { CoinPayments } from "cryptopay-sdk";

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

### Express.js REST API Server

```typescript
import { CryptoPaymentServer } from "cryptopay-sdk/express";

// Configure the server
const config = {
	port: 3000,
	logLevel: "dev",
	cors: {
		origin: ["http://localhost:3000"],
		methods: ["GET", "POST"],
	},
	rateLimit: {
		windowMs: 15 * 60 * 1000, // 15 minutes
		max: 100, // limit each IP to 100 requests
	},
	networks: {
		bitcoin: {
			testnet: true,
			blockbookUrl: "https://tbtc1.trezor.io",
		},
		ethereum: {
			testnet: true,
			rpcUrl: "https://goerli.infura.io/v3/YOUR_PROJECT_ID",
			chainId: 5,
		},
	},
};

// Start the server
const server = new CryptoPaymentServer(config);
server.start();
```

## Package Structure

```
packages/
├── coinlib/                 # Main entry point and unified interface
├── coinlib-express/         # Express.js REST API server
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

The Express.js module provides a comprehensive REST API:

### Health & Status

-  `GET /health` - Server health check

### Wallets

-  `POST /api/wallets/create` - Create a new wallet
-  `GET /api/wallets/:coinSymbol/:address` - Get wallet information
-  `POST /api/wallets/validate` - Validate an address

### Payments

-  `POST /api/payments/send` - Send a payment
-  `POST /api/payments/estimate-fee` - Estimate transaction fee
-  `GET /api/payments/status/:txId/:coinSymbol` - Get payment status

### Balances

-  `GET /api/balances/:coinSymbol/:address` - Get balance for an address
-  `POST /api/balances/batch` - Get balances for multiple addresses

### Transactions

-  `GET /api/transactions/:coinSymbol/:address` - Get transaction history
-  `GET /api/transactions/:coinSymbol/tx/:txId` - Get specific transaction
-  `POST /api/transactions/search` - Search transactions

### Example API Usage

```bash
# Create a Bitcoin wallet
curl -X POST http://localhost:3000/api/wallets/create \
  -H "Content-Type: application/json" \
  -d '{"coinSymbol": "BTC", "addressType": "p2wpkh"}'

# Send a payment
curl -X POST http://localhost:3000/api/payments/send \
  -H "Content-Type: application/json" \
  -d '{
    "fromAddress": "tb1q...",
    "toAddress": "tb1q...",
    "amount": "0.001",
    "coinSymbol": "BTC"
  }'

# Get balance
curl http://localhost:3000/api/balances/BTC/tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx
```

## Dependencies

### Core Blockchain Libraries

-  `@ethereumjs/common` - Ethereum common utilities
-  `@ethereumjs/tx` - Ethereum transaction handling
-  `@stellar/stellar-sdk` - Stellar blockchain operations
-  `bitcoinjs-lib` - Bitcoin operations
-  `tronweb` - Tron blockchain operations
-  `ripple-lib` - Ripple blockchain operations
-  `web3` - Ethereum web3 utilities

### Express.js & API Libraries

-  `express` - Web application framework
-  `cors` - Cross-origin resource sharing
-  `helmet` - Security middleware
-  `morgan` - HTTP request logger
-  `express-rate-limit` - Rate limiting middleware
-  `express-validator` - Input validation middleware
-  `compression` - Response compression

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
-  `npm run express:build` - Build Express module
-  `npm run express:dev` - Express development mode
-  `npm run express:start` - Start Express server
-  `npm run example:express` - Run Express example

## Architecture

The library follows a modular architecture where:

1. **coinlib** - Main package providing unified interface
2. **coinlib-express** - Express.js REST API server module
3. **coinlib-common** - Shared utilities, types, and base classes
4. **coinlib-{currency}** - Currency-specific implementations
5. **ts-common** - TypeScript utilities and helpers

Each currency package implements the same interface patterns:

-  **Payments** - Transaction creation and broadcasting
-  **Utils** - Address validation and utility functions
-  **Balance Monitor** - Balance tracking and notifications
-  **Factory** - Payment instance creation

The Express.js module provides:

-  **RESTful API** - Standard HTTP endpoints for all operations
-  **Security Middleware** - Helmet, CORS, rate limiting
-  **Input Validation** - Request validation and sanitization
-  **Error Handling** - Consistent error responses
-  **Logging** - Request/response logging with Morgan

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

## Security Features

The Express.js module includes comprehensive security features:

-  **Helmet**: Security headers protection
-  **CORS**: Cross-origin resource sharing configuration
-  **Rate Limiting**: Prevent API abuse with configurable limits
-  **Input Validation**: Validate all inputs with express-validator
-  **Error Handling**: Secure error responses without sensitive data exposure
-  **Request Logging**: Monitor API usage with configurable log levels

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
