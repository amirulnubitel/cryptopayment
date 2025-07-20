# Transaction History Tester - Multi-Coin Transaction History Tool

A comprehensive testing tool for the `getTransactionHistory` functionality across all supported cryptocurrencies in the coinlib package.

## Overview

This tool tests the newly implemented `getTransactionHistory` method that allows you to retrieve transaction history for any address across multiple cryptocurrency networks. It's designed to help developers test and validate the transaction history functionality.

## Features

-  ✅ **Multi-coin Support**: Test transaction history for BTC, ETH, XRP, XLM, TRX, LTC, BCH, DOGE
-  ✅ **Pagination**: Support for paginated results with configurable page size
-  ✅ **Direction Filtering**: Filter transactions by direction (sent, received, or all)
-  ✅ **Date Filtering**: Filter transactions by date range (where supported)
-  ✅ **Network Support**: Works with both mainnet and testnet
-  ✅ **Export Results**: Save test results to JSON files with timestamps
-  ✅ **Detailed Reporting**: Comprehensive success/failure reporting

## Quick Start

### Run with default configuration:

```bash
npm run tx:history
# or
node test/transaction-history-tester.js
```

### Run with help:

```bash
node test/transaction-history-tester.js --help
```

## Configuration

The tool uses `transaction-history-config.json` for configuration. If the file doesn't exist, it will be created with default settings.

### Basic Structure

```json
{
	"network": "mainnet",
	"addresses": [
		{
			"coin": "BTC",
			"address": "your-bitcoin-address",
			"description": "Description of this address"
		}
	],
	"options": {
		"page": 1,
		"limit": 10,
		"direction": "all"
	},
	"outputOptions": {
		"showDetails": true,
		"exportToJSON": true,
		"jsonFileName": "transaction-history-results.json"
	}
}
```

### Network Settings

-  `"network": "testnet"` - Use testnet for testing
-  `"network": "mainnet"` - Use mainnet for real addresses

### Adding Addresses

```json
{
	"coin": "BTC", // Coin symbol (BTC, ETH, XRP, etc.)
	"address": "address-to-test-here", // The address to get transaction history for
	"description": "Optional description" // Optional description
}
```

### Query Options

-  `page`: Page number for pagination (1-based)
-  `limit`: Number of transactions per page
-  `direction`: Transaction direction filter
   -  `"all"` - All transactions (default)
   -  `"sent"` - Only sent transactions
   -  `"received"` - Only received transactions

### Output Options

-  `showDetails: true` - Show detailed transaction information
-  `exportToJSON: true` - Save results to JSON file
-  `jsonFileName` - Base name for export file (timestamp will be added)

## Example Output

```
📜 Transaction History Tester
═══════════════════════════════════════════════════════════

🌍 Network: MAINNET
📋 Addresses to test: 3
📄 Page: 1, Limit: 5
🔄 Direction: all

₿ Testing BTC Transaction History...
   Address: 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
   Description: Genesis block address
   🔌 Initializing connection...
   📜 Fetching transaction history...
   ✅ Transaction history retrieved!
   📊 Total transactions: 1586
   📄 Page 1 of 318
   📝 Showing 5 transactions
   💰 Recent transactions:
     1. c62d28a95b5d... - 0.5 BTC (confirmed)
     2. 8b3d9ea94f98... - 1.2 BTC (confirmed)
     3. f4ab442a6d4c... - 0.001 BTC (pending)

📊 SUMMARY
═══════════════════════════════════════════════
📈 Total addresses tested: 8
✅ Successful tests: 6/8
📜 Total transactions found: 4523
💚 Supported coins: BTC, ETH, XRP, XLM, LTC, BCH
❌ Unsupported coins: DOGE, TRX
```

## Implementation Status

### Fully Implemented

-  **Bitcoin (BTC)**: ✅ Complete implementation with blockbook integration
-  **Bitcoin Cash (BCH)**: ✅ Complete implementation via BitcoinishPaymentsUtils
-  **Litecoin (LTC)**: ✅ Complete implementation via BitcoinishPaymentsUtils
-  **Dogecoin (DOGE)**: ✅ Complete implementation via BitcoinishPaymentsUtils

### Partially Implemented

-  **Ripple (XRP)**: ⚠️ Basic implementation, may need API optimization
-  **Stellar (XLM)**: ⚠️ Basic implementation, may need pagination improvements

### Placeholder Implementation

-  **Ethereum (ETH)**: ⏳ Placeholder implementation - needs integration with blockchain explorer
-  **Tron (TRX)**: ⏳ Placeholder implementation - needs TronGrid API integration

## Transaction History Data Structure

Each transaction in the history contains:

```typescript
interface TransactionHistoryItem {
	id: string; // Transaction ID
	amount: string; // Transaction amount in main denomination
	fee: string; // Transaction fee in main denomination
	fromAddress: string | null; // Sender address
	toAddress: string | null; // Receiver address
	timestamp: Date | null; // Transaction timestamp
	confirmations: number; // Number of confirmations
	isConfirmed: boolean; // Whether transaction is confirmed
	status: "pending" | "confirmed" | "failed"; // Transaction status
}
```

## Real Addresses for Testing

### Bitcoin Mainnet

```json
{
	"coin": "BTC",
	"address": "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
	"description": "Genesis block address (famous Bitcoin address)"
}
```

### Ethereum Mainnet

```json
{
	"coin": "ETH",
	"address": "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe",
	"description": "Ethereum Foundation address"
}
```

### Ripple Mainnet

```json
{
	"coin": "XRP",
	"address": "rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH",
	"description": "Active Ripple address"
}
```

**Note**: Replace the example addresses with real ones from blockchain explorers:

-  Bitcoin: blockstream.info, blockchain.info
-  Ethereum: etherscan.io
-  Ripple: xrpscan.com
-  Stellar: stellarchain.io

## Advanced Usage

### Multiple Addresses per Coin

```json
{
	"addresses": [
		{
			"coin": "BTC",
			"address": "address-1",
			"description": "First Bitcoin address"
		},
		{
			"coin": "BTC",
			"address": "address-2",
			"description": "Second Bitcoin address"
		}
	]
}
```

### Testing Different Directions

```json
{
	"options": {
		"direction": "sent" // Only test outgoing transactions
	}
}
```

### Custom Pagination

```json
{
	"options": {
		"page": 2,
		"limit": 50 // Get more transactions per page
	}
}
```

## Output Files

Results are exported to timestamped JSON files containing:

```json
{
	"generatedAt": "2025-07-20T10:30:45.123Z",
	"network": "mainnet",
	"totalAddresses": 8,
	"successfulTests": 6,
	"totalTransactions": 4523,
	"supportedCoins": ["BTC", "ETH", "XRP"],
	"testResults": [
		{
			"coin": "BTC",
			"address": "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
			"success": true,
			"history": {
				"transactions": [...],
				"page": 1,
				"limit": 5,
				"total": 1586,
				"totalPages": 318
			}
		}
	]
}
```

## Integration with Other Tools

This transaction history tester works well with:

-  **Transaction Checker**: Verify specific transactions found in history
-  **Balance Checker**: Cross-reference balances with transaction history
-  **Wallet Generator**: Test transaction history for generated addresses

## Error Handling

The tool handles various error scenarios:

-  ✅ Invalid addresses
-  ✅ Unsupported networks
-  ✅ API connection failures
-  ✅ Rate limiting
-  ✅ Network timeouts
-  ✅ Invalid pagination parameters

## Limitations

-  Some implementations are placeholders and need full API integration
-  Pagination may work differently across different blockchain APIs
-  Date filtering support varies by network
-  Rate limiting may affect large-scale testing

## Contributing

To improve the transaction history functionality:

1. Enhance placeholder implementations for ETH and TRX
2. Add date filtering support where missing
3. Optimize pagination for different API styles
4. Add support for token transaction history
5. Improve error handling and retry logic

## Support

For issues or questions about the transaction history functionality:

1. Check the implementation status above
2. Review the error messages in the test output
3. Verify address formats are correct for each network
4. Test with known active addresses first
