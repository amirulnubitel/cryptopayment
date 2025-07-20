# Broadcast Transaction Tester

This script tests the complete transaction lifecycle including creation, signing, and broadcasting for supported cryptocurrencies using the coinlib-sdk.

## Overview

The `create-broadcast-transaction.ts` script performs comprehensive testing of:

-  ✅ **Transaction Creation** - Creates unsigned transactions
-  ✅ **Transaction Signing** - Signs transactions with private keys
-  ✅ **Transaction Broadcasting** - Sends transactions to the blockchain (optional)

## Features

-  **🛡️ Dry Run Mode** - Test creation and signing without broadcasting
-  **💰 Balance Checking** - Verifies sufficient funds before transaction
-  **🔧 Multi-Coin Support** - Tests Bitcoin, Ethereum, Litecoin, and more
-  **📊 Detailed Reporting** - Comprehensive results with export options
-  **🔒 Security Focused** - Safe defaults and warning systems

## Quick Start

### 1. Compile TypeScript

```bash
npx tsc test/create-broadcast-transaction.ts
```

### 2. Run the Test

```bash
node test/create-broadcast-transaction.js
```

## Configuration

The script uses configuration from `transaction-history-config.json` and creates test transactions automatically. Key settings:

```typescript
{
  network: "testnet", // Use testnet for safety
  testTransactions: [
    {
      coin: "BTC",
      fromIndex: 0,
      toAddress: "tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
      amount: "0.00001",
      feeLevel: "medium",
      dryRun: true // Safe default - no broadcasting
    }
  ]
}
```

## Safety Features

### 🛡️ Dry Run Mode (Default)

-  **Enabled by default** for all transactions
-  Creates and signs transactions but **doesn't broadcast**
-  Perfect for testing without spending real funds

### ⚠️ Network Warnings

-  **Mainnet warnings** when using real networks
-  **Balance checks** before transaction creation
-  **Zero balance detection** and warnings

### 🔒 Security Measures

-  Uses test mnemonic by default (never use in production)
-  Doesn't log sensitive transaction data
-  Saves signed transactions securely

## Command Examples

### Basic Test (Dry Run)

```bash
# Compile and run with dry run (safe)
npx tsc test/create-broadcast-transaction.ts
node test/create-broadcast-transaction.js
```

### Advanced TypeScript Compilation Options

```bash
# Compile with specific config
npx tsc --project test/tsconfig.json test/create-broadcast-transaction.ts

# Compile with watch mode for development
npx tsc --watch test/create-broadcast-transaction.ts

# Compile with source maps for debugging
npx tsc --sourceMap test/create-broadcast-transaction.ts
```

## Output Files

The script generates several output files:

### 📊 Results Export

-  **`broadcast-transaction-results.json`** - Complete test results
-  Includes success/failure status for each step
-  Contains timing, fees, and error information

### 🔐 Signed Transactions

-  **`signed-transactions.json`** - Signed transaction data
-  **Keep this file secure** - contains signed transaction data
-  Can be used later for manual broadcasting

## Testing Different Scenarios

### Test Specific Coins

Modify the `testTransactions` array in the script:

```typescript
testTransactions: [
	{
		coin: "BTC",
		fromIndex: 0,
		toAddress: "your_test_address",
		amount: "0.00001",
		feeLevel: "low",
		dryRun: true,
	},
];
```

### Test Different Fee Levels

```typescript
feeLevel: "low" | "medium" | "high";
```

### Enable Live Broadcasting (DANGER)

```typescript
dryRun: false; // Will actually broadcast to blockchain!
```

## Troubleshooting

### Compilation Errors

```bash
# If you get module resolution errors
npx tsc --moduleResolution node test/create-broadcast-transaction.ts

# If you get ES module errors
npx tsc --module esnext test/create-broadcast-transaction.ts
```

### Runtime Errors

**"Coin not supported"**

-  Check if the coin is configured in coinlib-sdk
-  Verify the coin symbol is correct (BTC, ETH, etc.)

**"Insufficient balance"**

-  The test wallet has no funds
-  This is expected for test wallets
-  The script will warn but continue testing

**"Network connection failed"**

-  Check internet connection
-  Some networks may be temporarily unavailable
-  Try again later or use a different network

### Memory Issues

```bash
# Increase Node.js memory limit if needed
node --max-old-space-size=4096 test/create-broadcast-transaction.js
```

## Integration with Other Tests

This script works well with other test utilities:

### 1. Generate Test Wallets First

```bash
node test/wallet-generator.js
```

### 2. Check Balances

```bash
node test/balance-checker.js
```

### 3. Test Transaction Broadcasting

```bash
node test/create-broadcast-transaction.js
```

### 4. Verify Transactions

```bash
node test/transaction-checker.js
```

## Development Tips

### Adding New Cryptocurrencies

1. Add the coin to `testTransactions` array
2. Ensure coinlib-sdk supports the coin
3. Add appropriate test addresses for the network

### Custom Transaction Types

The script can be extended to test:

-  **Sweep transactions** - `createSweepTransaction`
-  **Multi-output transactions** - `createMultiOutputTransaction`
-  **Service transactions** - `createServiceTransaction`

### Error Handling

The script includes comprehensive error handling:

-  Network-specific errors
-  Balance insufficiency warnings
-  Transaction creation failures
-  Signing failures
-  Broadcasting failures

## Security Warnings

⚠️ **Never use the test mnemonic in production**
⚠️ **Never broadcast transactions on mainnet without proper testing**
⚠️ **Keep signed transaction files secure**
⚠️ **Always test on testnet first**

## Support

For issues:

1. Check the console output for detailed error messages
2. Review the exported JSON results
3. Verify your configuration matches the expected format
4. Test with individual coins first before batch testing

## Next Steps

After successful testing:

1. Integrate with your application
2. Implement proper key management
3. Add transaction monitoring
4. Set up error recovery mechanisms
