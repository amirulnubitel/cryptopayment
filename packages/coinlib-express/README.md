# Coinlib Express

A RESTful API server module for the cryptopayment library, built with Express.js.

## Features

- 🚀 Ready-to-use Express.js server
- 🔒 Security middleware (Helmet, CORS, Rate limiting)
- ✅ Input validation with express-validator
- 📊 Request logging with Morgan
- 🗜️ Response compression
- 🎯 RESTful API design
- 📚 Full TypeScript support
- 🔧 Configurable for all supported cryptocurrencies

## Supported Cryptocurrencies

- Bitcoin (BTC)
- Ethereum (ETH)
- Ripple (XRP)
- Stellar (XLM)
- Tron (TRX)
- Litecoin (LTC)
- Bitcoin Cash (BCH)
- Dogecoin (DOGE)

## Installation

```bash
npm install @cryptopayment/coinlib-express
```

## Quick Start

```typescript
import { CryptoPaymentServer, CryptoPaymentConfig } from '@cryptopayment/coinlib-express';

const config: CryptoPaymentConfig = {
  port: 3000,
  logLevel: 'dev',
  cors: {
    origin: ['http://localhost:3000'],
    methods: ['GET', 'POST']
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests
  },
  networks: {
    bitcoin: {
      testnet: true,
      blockbookUrl: 'https://tbtc1.trezor.io'
    },
    ethereum: {
      testnet: true,
      rpcUrl: 'https://goerli.infura.io/v3/YOUR_PROJECT_ID',
      chainId: 5
    }
  }
};

const server = new CryptoPaymentServer(config);
server.start();
```

## API Endpoints

### Health Check
- `GET /health` - Server health status

### Wallets
- `POST /api/wallets/create` - Create a new wallet
- `GET /api/wallets/:coinSymbol/:address` - Get wallet information
- `POST /api/wallets/validate` - Validate an address

### Payments
- `POST /api/payments/send` - Send a payment
- `POST /api/payments/estimate-fee` - Estimate transaction fee
- `GET /api/payments/status/:txId/:coinSymbol` - Get payment status

### Balances
- `GET /api/balances/:coinSymbol/:address` - Get balance for an address
- `POST /api/balances/batch` - Get balances for multiple addresses

### Transactions
- `GET /api/transactions/:coinSymbol/:address` - Get transaction history
- `GET /api/transactions/:coinSymbol/tx/:txId` - Get specific transaction
- `POST /api/transactions/search` - Search transactions

## Example Usage

### Create a Wallet

```bash
curl -X POST http://localhost:3000/api/wallets/create \
  -H "Content-Type: application/json" \
  -d '{
    "coinSymbol": "BTC",
    "addressType": "p2wpkh"
  }'
```

### Send a Payment

```bash
curl -X POST http://localhost:3000/api/payments/send \
  -H "Content-Type: application/json" \
  -d '{
    "fromAddress": "tb1q...",
    "toAddress": "tb1q...",
    "amount": "0.001",
    "coinSymbol": "BTC",
    "privateKey": "your_private_key"
  }'
```

### Get Balance

```bash
curl http://localhost:3000/api/balances/BTC/tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx
```

## Configuration

### CryptoPaymentConfig Interface

```typescript
interface CryptoPaymentConfig {
  port?: number;                    // Server port (default: 3000)
  cors?: CorsOptions;              // CORS configuration
  logLevel?: string;               // Morgan log level
  rateLimit?: RateLimitConfig;     // Rate limiting settings
  apiKey?: string;                 // Optional API key protection
  networks?: NetworksConfig;       // Blockchain network settings
}
```

### Network Configuration

Configure different blockchain networks:

```typescript
const config: CryptoPaymentConfig = {
  networks: {
    bitcoin: {
      testnet: false,
      blockbookUrl: 'https://btc1.trezor.io'
    },
    ethereum: {
      testnet: false,
      rpcUrl: 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
      chainId: 1
    },
    ripple: {
      testnet: false,
      server: 'wss://xrpl.ws'
    }
  }
};
```

## Security Features

- **Helmet**: Security headers
- **CORS**: Cross-origin resource sharing protection
- **Rate Limiting**: Prevent abuse
- **Input Validation**: Validate all inputs
- **Error Handling**: Secure error responses

## Development

### Build

```bash
npm run build
```

### Watch Mode

```bash
npm run dev
```

### Start Server

```bash
npm start
```

## Response Format

All API responses follow this format:

```typescript
{
  "success": boolean,
  "data"?: any,
  "error"?: string,
  "message"?: string,
  "timestamp": string
}
```

### Success Response

```json
{
  "success": true,
  "data": {
    "address": "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx",
    "balance": "1.50000000"
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Error Response

```json
{
  "success": false,
  "error": "Invalid address format",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## License

MIT
