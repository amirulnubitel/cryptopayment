# Transaction Checker - Multi-Coin Transaction Information Tool

This tool checks transaction information (txid) across all supported cryptocurrencies, providing detailed status, confirmation info, and transaction data.

## Features

✅ **Multi-Coin Support**: Bitcoin, Ethereum, Ripple, Stellar, Tron, Litecoin, Bitcoin Cash, Dogecoin  
✅ **Transaction Status**: Check confirmation status and confirmation count  
✅ **Transaction Details**: Amount, fees, from/to addresses, timestamps  
✅ **Block Information**: Current block, confirmation block, confirmation ID  
✅ **Network Support**: Both mainnet and testnet transaction checking  
✅ **Export Results**: Save results to timestamped JSON files  
✅ **Batch Processing**: Check multiple transactions at once

## Quick Start

1. **Run with default configuration:**

   ```bash
   npm run tx:check
   ```

2. **Show help and usage:**

   ```bash
   npm run tx:help
   ```

3. **Edit configuration:**
   ```bash
   # Edit the generated transaction-config.json file
   # Add your real transaction IDs
   ```

## Configuration

The tool uses `transaction-config.json` for configuration:

### Basic Structure

```json
{
	"network": "testnet",
	"transactions": [
		{
			"coin": "BTC",
			"txid": "your-bitcoin-transaction-id",
			"description": "Description of this transaction"
		}
	],
	"outputOptions": {
		"showDetails": true,
		"showRawData": false,
		"exportToJSON": true,
		"jsonFileName": "transaction-results.json"
	}
}
```

### Network Settings

-  `"network": "testnet"` - Use testnet for testing
-  `"network": "mainnet"` - Use mainnet for real transactions

### Adding Transactions

```json
{
	"coin": "BTC", // Coin symbol (BTC, ETH, XRP, etc.)
	"txid": "transaction-id-here", // The transaction ID to check
	"description": "Optional description" // Optional description
}
```

### Output Options

-  `showDetails: true` - Show detailed transaction information
-  `showRawData: false` - Include raw transaction data (can be large)
-  `exportToJSON: true` - Save results to JSON file
-  `jsonFileName` - Base name for export file (timestamp will be added)

## Example Output

```
🔍 Transaction Information Checker
═══════════════════════════════════════════════════════════

🌍 Network: TESTNET
📋 Transactions to check: 3

₿ Checking BTC Transaction...
   TXID: 8ac60eb9575db5b2d987e29f301b5b819ea83a5c6579d282d189cc04b8e151ef
   Description: My Bitcoin payment
   🔍 Fetching transaction information...
   ✅ Transaction found!
   💰 Amount: 0.001 BTC
   💸 Fee: 0.00005 BTC
   📊 Status: ✅ Confirmed
   🔢 Confirmations: 15
   📅 Confirmed: 2025-07-20T10:30:45.000Z
   📤 From: tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh
   📥 To: tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4

📊 SUMMARY
═══════════════════════════════════════════════
📈 Total transactions checked: 3
✅ Successful checks: 3/3
🔒 Confirmed transactions: 2/3
💚 Supported coins: BTC, ETH, XRP

🔍 TRANSACTION STATUS BREAKDOWN
═══════════════════════════════════════════════
₿ BTC: ✅ Confirmed (15 confirmations)
🔷 ETH: ⏳ Pending (2 confirmations)
💧 XRP: ✅ Confirmed (1205 confirmations)
```

## Supported Transaction Information

### Basic Information

-  **Transaction ID**: Unique transaction identifier
-  **Amount**: Transaction amount in native currency
-  **Fee**: Network fee paid for the transaction
-  **Status**: Confirmed or pending status

### Confirmation Details

-  **Confirmations**: Number of block confirmations
-  **Confirmed**: Whether transaction is confirmed
-  **Confirmation Timestamp**: When transaction was confirmed
-  **Confirmation ID**: Block hash or ledger ID containing the transaction

### Address Information

-  **From Address**: Sender address (when available)
-  **To Address**: Receiver address (when available)

### Block Information

-  **Current Block**: Latest block number on the network
-  **Confirmation Block**: Block number where transaction was included
-  **Execution Status**: Whether transaction executed successfully (important for smart contracts)

## Coin-Specific Notes

### Bitcoin (BTC) / Litecoin (LTC) / Bitcoin Cash (BCH) / Dogecoin (DOGE)

-  Uses block confirmations
-  Shows UTXO-based transaction details
-  From/To addresses may show multiple addresses

### Ethereum (ETH)

-  Shows gas fees and execution status
-  Important for smart contract transactions
-  May include token transfer information

### Ripple (XRP)

-  Uses ledger confirmations
-  Very fast confirmation times
-  May include destination tags

### Stellar (XLM)

-  Uses ledger confirmations
-  Fast confirmation times
-  May include memo information

### Tron (TRX)

-  Shows energy and bandwidth costs
-  Smart contract execution status
-  May include token transfers

## Real Transaction IDs for Testing

### Bitcoin Testnet

```json
{
	"coin": "BTC",
	"txid": "8ac60eb9575db5b2d987e29f301b5b819ea83a5c6579d282d189cc04b8e151ef",
	"description": "Bitcoin testnet transaction"
}
```

### Ethereum Testnet (Goerli/Sepolia)

```json
{
	"coin": "ETH",
	"txid": "0x742d35cc6442b4e1fb5e5e52e2b8eec51b4912a8ad8be1a6e8bb8f0e3c4e09ab",
	"description": "Ethereum testnet transaction"
}
```

**Note**: Replace the example transaction IDs with real ones from blockchain explorers:

-  Bitcoin: blockstream.info, blockchain.info
-  Ethereum: etherscan.io
-  Ripple: xrpscan.com
-  Stellar: stellarchain.io
-  Tron: tronscan.org

## Error Handling

### Common Issues

1. **"Transaction not found"**

   -  Check the transaction ID is correct
   -  Ensure you're using the right network (mainnet/testnet)
   -  Transaction might be too old or not yet propagated

2. **"Coin not supported"**

   -  Check the coin symbol is correct (BTC, ETH, XRP, etc.)
   -  Ensure the coinlib supports that specific coin

3. **"Network connection failed"**
   -  Check internet connection
   -  Network API might be temporarily down
   -  Try again later

### Best Practices

1. **Start with testnet** to avoid issues with real transactions
2. **Use recent transactions** (within last few months)
3. **Verify transaction IDs** from official block explorers
4. **Check network compatibility** (don't use mainnet txids on testnet)

## Output Files

Results are exported to timestamped JSON files containing:

```json
{
	"generatedAt": "2025-07-20T10:30:45.123Z",
	"network": "testnet",
	"totalTransactions": 3,
	"successfulChecks": 3,
	"confirmedTransactions": 2,
	"supportedCoins": ["BTC", "ETH", "XRP"],
	"transactions": [
		{
			"coin": "BTC",
			"txid": "...",
			"success": true,
			"info": {
				"amount": "0.001",
				"fee": "0.00005",
				"isConfirmed": true,
				"confirmations": 15
				// ... more details
			}
		}
	]
}
```

## Advanced Usage

### Multiple Transactions per Coin

```json
{
	"transactions": [
		{
			"coin": "BTC",
			"txid": "transaction-1-id",
			"description": "First Bitcoin transaction"
		},
		{
			"coin": "BTC",
			"txid": "transaction-2-id",
			"description": "Second Bitcoin transaction"
		}
	]
}
```

### Raw Transaction Data

Set `"showRawData": true` to include complete raw transaction data in results. Useful for development but makes output much larger.

### Custom Export Filename

```json
{
	"outputOptions": {
		"jsonFileName": "my-tx-results.json"
	}
}
```

## Integration with Other Tools

This transaction checker works well with:

-  **Balance Checker**: Verify balances after transactions
-  **Wallet Generator**: Check transactions from generated addresses
-  **Ripple Tester**: Test Ripple-specific transaction features

## Development

The transaction checker uses the same coinlib-sdk infrastructure as the balance checker and wallet generator, providing consistent behavior across all supported cryptocurrencies.
