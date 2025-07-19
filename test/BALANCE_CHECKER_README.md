# Balance Checker - Comprehensive Wallet Testing Tool

This tool generates wallet addresses and fetches balance information for all supported cryptocurrencies in the coinlib-sdk.

## Features

✅ **Multi-Coin Support**: Bitcoin, Ethereum, Ripple, Stellar, Tron, Litecoin, Bitcoin Cash, Dogecoin  
✅ **Real-time Balance Checking**: Fetches confirmed, unconfirmed, and spendable balances  
✅ **Configurable Generation**: Set number of addresses per coin  
✅ **Network Selection**: Support for both mainnet and testnet  
✅ **Export Results**: Saves all data to JSON file  
✅ **Error Handling**: Graceful handling of unsupported coins and network errors  
✅ **Private Key Display**: Optional private key extraction (use with caution)

## Quick Start

1. **Run with default settings:**

   ```bash
   npm run balance:check
   ```

2. **Show help and options:**
   ```bash
   npm run balance:help
   ```

## Configuration

The tool uses `balance-config.json` for configuration. Edit this file to customize:

### Network Settings

-  `"network": "testnet"` - Use testnet for safe testing
-  `"network": "mainnet"` - Use mainnet for real balances (be careful!)

### Address Generation

-  `"addressesToGenerate": 2` - Number of addresses to generate per coin

### Coin Selection

Enable/disable specific coins:

```json
{
	"symbol": "BTC",
	"name": "Bitcoin",
	"enabled": true
}
```

### Output Options

```json
{
	"showMnemonic": true, // Show recovery phrase
	"showSeed": false, // Show seed hex
	"showPrivateKeys": true, // Show private keys (SENSITIVE!)
	"showBalances": true, // Fetch real-time balances
	"exportToJSON": true, // Save results to file
	"includeBalanceDetails": true // Include detailed balance info
}
```

## Example Output

```
🔍 Comprehensive Wallet Balance Checker
═══════════════════════════════════════

🔐 Mnemonic: abandon abandon abandon...
🌍 Network: TESTNET
📊 Addresses per coin: 2

₿ Processing Bitcoin (BTC)...
   Address 0: tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh
   Fetching balance...
   💰 Confirmed: 0 BTC
   🔄 Unconfirmed: 0 BTC
   💸 Spendable: 0 BTC

🔷 Processing Ethereum (ETH)...
   Address 0: 0x742C3cF9Af45f91B109a81EfBef3283B9Cb0d354
   Fetching balance...
   💰 Confirmed: 0.5 ETH
   🔄 Unconfirmed: 0 ETH
   💸 Spendable: 0.5 ETH
```

## Output Files

Results are exported to timestamped JSON files:

-  `wallet-balances-2025-01-20T10-30-45-123Z.json`

## Security Notes

⚠️ **IMPORTANT SECURITY WARNINGS:**

1. **Private Keys**: When `showPrivateKeys` is enabled, the output contains sensitive private keys
2. **Mnemonic Phrases**: Recovery phrases can restore all wallets - keep them secure
3. **File Security**: Exported JSON files contain sensitive data - store securely
4. **Network Selection**: Always use testnet for testing unless you need real balances

## Supported Coins

| Coin         | Symbol | Status | Balance Support |
| ------------ | ------ | ------ | --------------- |
| Bitcoin      | BTC    | ✅     | ✅              |
| Ethereum     | ETH    | ✅     | ✅              |
| Ripple       | XRP    | ✅     | ✅              |
| Stellar      | XLM    | ✅     | ✅              |
| Tron         | TRX    | ✅     | ✅              |
| Litecoin     | LTC    | ✅     | ✅              |
| Bitcoin Cash | BCH    | ✅     | ✅              |
| Dogecoin     | DOGE   | ✅     | ✅              |

## Troubleshooting

### Common Issues

1. **"Network not supported"** - Make sure the coin is enabled in the config
2. **"Balance fetch failed"** - Network connectivity or API rate limiting
3. **"Private key extraction failed"** - Some coins have different key formats

### Tips for Testing

1. **Start with testnet** to avoid using real funds
2. **Generate small numbers of addresses** to avoid rate limits
3. **Test one coin at a time** if experiencing issues
4. **Check network connectivity** if balance fetching fails

## Advanced Usage

### Custom Mnemonic

```json
{
	"customMnemonic": "your twelve word recovery phrase here..."
}
```

### Single Coin Testing

Disable all coins except the one you want to test:

```json
{
	"supportedCoins": [
		{
			"symbol": "BTC",
			"name": "Bitcoin",
			"enabled": true
		}
	]
}
```

## API Rate Limits

Different networks have different rate limits:

-  **Bitcoin/Litecoin**: Blockbook APIs may rate limit
-  **Ethereum**: RPC endpoints have limits
-  **Ripple/Stellar**: Official APIs have rate limits
-  **Tron**: TronGrid has rate limits

If you encounter rate limiting:

1. Reduce `addressesToGenerate`
2. Add delays between requests
3. Use your own RPC endpoints

## Development

The balance checker uses the same coinlib-sdk that powers the main library, so it's also useful for:

-  Testing new coin integrations
-  Verifying balance calculation logic
-  Network connectivity testing
-  API endpoint validation
