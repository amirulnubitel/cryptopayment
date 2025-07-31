# CoinPaymentsSDK Tests

This directory contains test files for the CoinPaymentsSDK.

## Test Files

### 1. `coinpayments-sdk-test.ts`

Comprehensive test suite that covers all major functionality of the CoinPaymentsSDK:

-  SDK initialization
-  Single and multi-coin utilities
-  Server information retrieval
-  Account information queries
-  Fee estimation
-  Subscription/notification handling
-  Error handling

### 2. `quick-test.ts`

Quick test script for basic functionality verification:

-  Simple Bitcoin-only test
-  Basic connection and account info retrieval
-  Quick smoke test for development

## Running Tests

### Using npm scripts:

```bash
# Run comprehensive test suite
npm run test:sdk

# Run quick test
npm run test:sdk:quick

# Run interactive test menu
npm run test:sdk:interactive
```

### Direct execution:

```bash
# Comprehensive tests
npx tsx test/coinpayments-sdk-test.ts

# Quick test
npx tsx test/quick-test.ts

# Interactive mode
npx tsx test/coinpayments-sdk-test.ts --interactive
```

## Test Configuration

The tests use the following configuration:

-  **Network**: Mainnet
-  **Test Coins**: BTC, ETH, XRP
-  **Debug Mode**: Enabled
-  **Auto Connect**: Enabled

### Test Addresses

The tests use public addresses for testing account information:

-  **BTC**: `1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2`
-  **ETH**: `0x742d35cc6cf8c6f14d4f31a7ad8a90b6d2b8f925`
-  **XRP**: `rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH`

## What the Tests Cover

### ✅ SDK Initialization

-  Creating SDK instances
-  Initializing with specific coins
-  Checking initialization status

### ✅ Network Connectivity

-  Connecting to blockchain networks
-  Server information retrieval
-  Connection status monitoring

### ✅ Account Operations

-  Account information retrieval
-  Balance checking
-  Transaction history (basic)

### ✅ Fee Estimation

-  Dynamic fee calculation
-  Multiple fee level support

### ✅ Subscriptions

-  Address notifications
-  Block notifications
-  Event handling

### ✅ Error Handling

-  Invalid address handling
-  Network error recovery
-  Uninitialized coin handling

### ✅ Utility Functions

-  Single coin instances
-  Multi-coin instances
-  Coin support validation

## Sample Output

```
🚀 Starting CoinPaymentsSDK Tests...

📋 Testing SDK Initialization...
  ✓ SDK instance created
  ✓ SDK initialized with coins: BTC,ETH,XRP
  ✓ SDK initialized: true
  ✓ Network: mainnet
  ✓ Initialized coins: BTC,ETH,XRP

🌐 Testing Server Information...
  📡 Testing BTC server info...
    ✓ Connected to BTC
    ✓ BTC Server Info: { name: 'Bitcoin', version: '2.5.0', blockHeight: 850123, network: 'BTC' }

👤 Testing Account Information...
  📊 Testing BTC account info for 1BvBMSEYs...
    ✓ BTC Account Info: { balance: '0', empty: true, totalTxs: 0 }

✅ All tests completed successfully!
```

## Troubleshooting

### Common Issues

1. **Connection Timeouts**

   -  Check internet connectivity
   -  Try different server endpoints
   -  Increase timeout values

2. **Invalid Addresses**

   -  Ensure addresses are valid for the specific network
   -  Check address format (mainnet vs testnet)

3. **Rate Limiting**
   -  Add delays between requests
   -  Use fewer concurrent connections

### Debug Mode

Enable debug mode for verbose logging:

```typescript
const sdk = new CoinPaymentsSDK({
	network: NetworkType.Mainnet,
	debug: true, // Enable debug logging
});
```

## Contributing

To add new tests:

1. Create test functions in the appropriate test file
2. Add them to the test runner
3. Update this README with the new test coverage
4. Add corresponding npm scripts if needed
