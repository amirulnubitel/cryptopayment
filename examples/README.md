# CoinPayments Usage Examples

This directory contains practical examples demonstrating how to use the `CoinPayments` class for cryptocurrency operations.

## Files

### 1. `simple-coinpayments-demo.ts`

A straightforward, easy-to-understand example showing basic CoinPayments functionality:

-  Creating CoinPayments instances
-  Deriving cryptocurrency addresses
-  Getting account information and balances
-  Working with different networks (mainnet/testnet)
-  Error handling

### 2. `coinpayments-usage-sample.ts`

A comprehensive example with advanced features:

-  Multiple cryptocurrency support
-  Proxy configuration
-  Detailed error handling
-  Multiple account derivation
-  Network comparison

## How to Run

### Prerequisites

Make sure you have the project dependencies installed:

```bash
npm install
```

### Running the Simple Demo

```bash
# Using Node.js with TypeScript compilation
npx tsx examples/simple-coinpayments-demo.ts

# Or compile and run
npx tsc examples/simple-coinpayments-demo.ts --target es2020 --moduleResolution node
node examples/simple-coinpayments-demo.js
```

### Running the Comprehensive Example

```bash
# Using Node.js with TypeScript compilation
npx tsx examples/coinpayments-usage-sample.ts

# Or compile and run
npx tsc examples/coinpayments-usage-sample.ts --target es2020 --moduleResolution node
node examples/coinpayments-usage-sample.js
```

### Using as Modules

You can also import and use individual functions:

```typescript
import { basicCoinPaymentsExample, multiCurrencyExample } from "./simple-coinpayments-demo";

// Run specific examples
await basicCoinPaymentsExample();
await multiCurrencyExample();
```

## What the Examples Demonstrate

### Basic Operations

-  **Initialization**: Creating CoinPayments instances with different configurations
-  **Address Derivation**: Generating cryptocurrency addresses using HD wallet derivation
-  **Account Information**: Retrieving account balances and transaction history
-  **Network Types**: Working with both mainnet and testnet networks

### Advanced Features

-  **Multi-Currency Support**: Working with Bitcoin, Ethereum, Litecoin, and other cryptocurrencies
-  **Error Handling**: Proper error handling for network issues and invalid inputs
-  **Proxy Support**: Configuring SOCKS proxy for network requests
-  **Wallet Generation**: Creating new wallets with secure mnemonic phrases

### Network Operations

-  **Server Information**: Getting blockchain server details
-  **Balance Checking**: Retrieving account balances
-  **Connection Management**: Proper connection and disconnection handling

## Important Security Notes

⚠️ **SECURITY WARNINGS**:

-  The examples use a well-known test mnemonic phrase
-  **NEVER** use the test mnemonic for real cryptocurrency funds
-  Always generate new, secure mnemonic phrases for production use
-  Store mnemonic phrases securely and never share them
-  Use testnet for development and testing

## Network Connectivity

Some operations require internet connectivity to blockchain networks:

-  Getting server information
-  Retrieving account balances
-  Fetching transaction history

If you're running without internet or if blockchain services are unavailable, these operations will fail gracefully with error messages.

## Supported Cryptocurrencies

The examples demonstrate usage with:

-  **Bitcoin (BTC)** - both mainnet and testnet
-  **Ethereum (ETH)**
-  **Litecoin (LTC)**
-  And many others supported by the CoinPayments library

## Error Handling

The examples include comprehensive error handling for common scenarios:

-  Invalid mnemonic phrases
-  Network connectivity issues
-  Unsupported cryptocurrencies
-  Invalid configuration parameters

## Next Steps

After running these examples:

1. Review the `CoinPayments` class source code
2. Explore the HD wallet functionality
3. Test with different cryptocurrencies
4. Implement proper error handling for your specific use case
5. Consider security best practices for production deployment

## Getting Help

If you encounter issues:

1. Check that all dependencies are installed
2. Verify network connectivity
3. Review error messages for specific guidance
4. Consult the main project documentation
