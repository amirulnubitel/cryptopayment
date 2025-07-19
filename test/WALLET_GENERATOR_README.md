# 🔐 Test Wallet Address Generator

Generate test wallet addresses for all supported cryptocurrencies with ease!

## 🚀 Quick Start

### 1. Build the project first:

```bash
npm run build
```

### 2. Generate test wallets:

```bash
npm run wallet:generate
```

## 📱 Supported Cryptocurrencies

| Symbol | Name         | Network Support    |
| ------ | ------------ | ------------------ |
| BTC    | Bitcoin      | ✅ Mainnet/Testnet |
| ETH    | Ethereum     | ✅ Mainnet/Testnet |
| XRP    | Ripple       | ✅ Mainnet/Testnet |
| XLM    | Stellar      | ✅ Mainnet/Testnet |
| TRX    | Tron         | ✅ Mainnet/Testnet |
| LTC    | Litecoin     | ✅ Mainnet/Testnet |
| BCH    | Bitcoin Cash | ✅ Mainnet/Testnet |
| DOGE   | Dogecoin     | ✅ Mainnet/Testnet |

## 🛠️ Available Commands

### Quick Generation (Recommended)

```bash
npm run wallet:generate
```

Uses configuration file `wallet-config.json` for customizable generation.

### Full Featured Generator

```bash
npm run wallet:generate:full
```

Comprehensive generator with color output and JSON export.

### Simple Generator

```bash
npm run wallet:generate:simple
```

Lightweight version for basic address generation.

### Manual Generator

```bash
npm run wallet:generate:manual          # Testnet
npm run wallet:generate:mainnet        # Mainnet (⚠️ Use carefully!)
```

## ⚙️ Configuration

Edit `wallet-config.json` to customize:

```json
{
	"network": "testnet",
	"supportedCoins": [
		{
			"symbol": "BTC",
			"name": "Bitcoin",
			"enabled": true,
			"addressesToGenerate": 5
		}
	],
	"outputOptions": {
		"showMnemonic": true,
		"exportToJSON": true,
		"jsonFileName": "test-wallets.json"
	}
}
```

## 📊 Example Output

```
⚡ Quick Start Test Wallet Generator
═════════════════════════════════════════
🔐 Mnemonic: abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about
🌍 Network: TESTNET

₿ Generating Bitcoin (BTC) wallets...
   Address 0: tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx
   Address 1: tb1qrp33g0gtplr4t0t9uc3sqg8rtqfq77x8rya2tx

🔷 Generating Ethereum (ETH) wallets...
   Address 0: 0x742d35Cc6634C0532925a3b8D84431CEAC9Df3B4
   Address 1: 0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed

💾 Results exported to: test-wallets.json
📊 Summary:
   Generated 16 wallet addresses
   Network: TESTNET
✅ Generation completed!
```

## 🔒 Security Notes

### For Development (Testnet)

-  ✅ Safe for testing
-  ✅ No real money involved
-  ✅ Free test coins from faucets
-  ✅ Full functionality testing

### For Production (Mainnet)

-  ⚠️ Uses real cryptocurrency
-  ⚠️ Keep mnemonics secure
-  ⚠️ Never commit secrets to Git
-  ⚠️ Use hardware wallets for large amounts

## 🎯 Use Cases

### Development & Testing

-  API integration testing
-  UI/UX development
-  Transaction flow testing
-  Multi-coin wallet development

### Education & Learning

-  Understanding HD wallets
-  Exploring derivation paths
-  Testing different address types
-  Learning crypto fundamentals

### Integration

-  Payment gateway testing
-  Exchange integration
-  DApp development
-  Cross-chain applications

## 💡 Tips

1. **Always use testnet** for development
2. **Save your mnemonics** securely
3. **Use environment variables** for secrets
4. **Test thoroughly** before mainnet
5. **Keep backups** of important wallets

## 🔧 Advanced Usage

### Custom Mnemonic

Set `customMnemonic` in `wallet-config.json`:

```json
{
	"customMnemonic": "your twelve word mnemonic phrase here"
}
```

### Programmatic Usage

```typescript
import { TestWalletGenerator } from "./create-test-wallets.js";
import { NetworkType } from "./packages/coinlib-common/index.js";

const generator = new TestWalletGenerator(NetworkType.Testnet);
await generator.generateAllWallets();
```

## 🆘 Troubleshooting

### Build Issues

```bash
npm run clean
npm run build
```

### Missing Dependencies

```bash
npm install
```

### TypeScript Errors

Make sure all packages are built:

```bash
npm run build
```

## 📚 Documentation

-  [Complete Generation Guide](TEST_WALLET_GENERATION_GUIDE.md)
-  [API Documentation](packages/coinlib/README.md)
-  [Express Server](packages/coinlib-express/README.md)

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch
3. Add wallet generation improvements
4. Test thoroughly
5. Submit a pull request

---

**Happy wallet generating! 🎉**

_Remember: Always use testnet for development and testing!_
