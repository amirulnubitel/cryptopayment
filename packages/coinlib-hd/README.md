# HD Wallet - Multi-Currency Hierarchical Deterministic Wallet

A comprehensive HD wallet implementation supporting multiple cryptocurrencies with BIP32/BIP44/BIP49/BIP84/BIP86 derivation paths.

## Features

-  🔐 **Secure Mnemonic Generation**: BIP39 compliant mnemonic phrase generation and validation
-  🌐 **Multi-Currency Support**: Bitcoin, Ethereum, Litecoin, Bitcoin Cash, Dogecoin, and many more
-  🔄 **Multiple Networks**: Mainnet and Testnet support for all supported coins
-  📊 **BIP Standards**: Full support for BIP32, BIP44, BIP49, BIP84, and BIP86 derivation paths
-  🎯 **Easy Integration**: Simple API with TypeScript support
-  ⚡ **Lightweight**: Minimal dependencies and optimized for performance

## Quick Start

### Installation

```bash
npm install coinlib-sdk
```

### Basic Usage

```typescript
import { HDWallet, CoinShortcut, NetworkType } from "coinlib-sdk/coinlib-hd";

// Generate a new wallet
const wallet = HDWallet.generate(12, "english");
console.log("Mnemonic:", wallet.getMnemonic());

// Derive Bitcoin address
const btcAccount = wallet.deriveAccount("BTC", "mainnet", { addressIndex: 0 });
console.log("Bitcoin Address:", btcAccount.address);
console.log("Derivation Path:", btcAccount.derivationPath);
```

### Restore from Mnemonic

```typescript
const mnemonic = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const wallet = HDWallet.fromMnemonic(mnemonic);

// Get Ethereum address
const ethAccount = wallet.deriveAccount("ETH", "mainnet");
console.log("Ethereum Address:", ethAccount.address);
```

## Supported Cryptocurrencies

### Bitcoin Family

-  **BTC** - Bitcoin (Mainnet)
-  **TEST** - Bitcoin Testnet
-  **LTC** - Litecoin
-  **BCH** - Bitcoin Cash
-  **DOGE** - Dogecoin
-  **DASH** - Dash
-  **BTG** - Bitcoin Gold
-  **ZEC** - Zcash
-  **DGB** - DigiByte
-  **RVN** - Ravencoin
-  **MONA** - Monacoin
-  **GRS** - Groestlcoin

### Ethereum Family

-  **ETH** - Ethereum
-  **ETC** - Ethereum Classic
-  **BSC** - BNB Smart Chain
-  **POL** - Polygon
-  **ARB** - Arbitrum One
-  **OP** - Optimism
-  **BASE** - Base

### Other Major Cryptocurrencies

-  **XRP** - Ripple
-  **XLM** - Stellar
-  **ADA** - Cardano
-  **DOT** - Polkadot
-  **SOL** - Solana
-  **ATOM** - Cosmos
-  **TRX** - Tron

## API Reference

### HDWallet Class

#### Static Methods

```typescript
// Generate new wallet
HDWallet.generate(wordCount?: 12 | 15 | 18 | 21 | 24, language?: string, passphrase?: string): HDWallet

// Create from mnemonic
HDWallet.fromMnemonic(mnemonic: string, passphrase?: string, language?: string): HDWallet

// Create from seed
HDWallet.fromSeed(seed: Buffer): HDWallet
```

#### Instance Methods

```typescript
// Get wallet information
getMnemonic(): string
getSeed(): Buffer
getMasterPrivateKey(): string
getMasterPublicKey(): string
getSupportedCoins(): string[]

// Derive accounts
deriveAccount(coin: CoinShortcut, network: NetworkType, options?: AccountOptions): AccountInfo
deriveAccounts(coin: CoinShortcut, network: NetworkType, count: number, options?: AccountOptions): AccountInfo[]

// Get coin information
getCoinInfo(coin: CoinShortcut, network: NetworkType): CoinInfo

// Sign messages
signMessage(message: string | Buffer, coin: CoinShortcut, network: NetworkType, options?: AccountOptions): Buffer

// Export wallet
export(includePrivateKeys: boolean): object
```

### Account Options

```typescript
interface AccountOptions {
	accountIndex?: number; // Account index (default: 0)
	addressIndex?: number; // Address index (default: 0)
	isChange?: boolean; // Change address flag (default: false)
	customPath?: string; // Custom derivation path
	addressType?: AddressType; // Address type to generate
}
```

### Account Information

```typescript
interface AccountInfo {
	accountIndex: number;
	addressIndex: number;
	derivationPath: string;
	publicKey: Buffer;
	privateKey?: Buffer;
	wif?: string; // Bitcoin family only
	address: string;
	xpub: string;
	xprv?: string;
}
```

## Derivation Paths

The HD wallet supports multiple BIP standards:

### BIP44 (Legacy)

```
m/44'/coin_type'/account'/change/address_index
```

### BIP49 (SegWit in P2SH)

```
m/49'/coin_type'/account'/change/address_index
```

### BIP84 (Native SegWit)

```
m/84'/coin_type'/account'/change/address_index
```

### BIP86 (Taproot)

```
m/86'/coin_type'/account'/change/address_index
```

## Address Types

-  **p2pkh**: Legacy addresses (1...)
-  **p2sh**: Script hash addresses (3...)
-  **p2wpkh**: Native SegWit addresses (bc1...)
-  **p2tr**: Taproot addresses (bc1p...)
-  **ethereum**: Ethereum-style addresses (0x...)
-  **ripple**: Ripple addresses (r...)
-  **stellar**: Stellar addresses (G...)

## Examples

### Generate Multiple Addresses

```typescript
const wallet = HDWallet.generate();

// Generate first 5 Bitcoin addresses
const btcAddresses = wallet.deriveAccounts("BTC", "mainnet", 5);
btcAddresses.forEach((account, index) => {
	console.log(`Address ${index}: ${account.address}`);
});
```

### Multi-Currency Wallet

```typescript
const wallet = HDWallet.generate();
const coins: CoinShortcut[] = ["BTC", "ETH", "LTC", "BCH"];

coins.forEach((coin) => {
	const account = wallet.deriveAccount(coin, "mainnet");
	console.log(`${coin}: ${account.address}`);
});
```

### Custom Derivation Paths

```typescript
const wallet = HDWallet.generate();

// Use custom path
const customAccount = wallet.getAccountByPath("m/44'/0'/0'/0/5");

// Different address types (Bitcoin family)
const legacyAddress = wallet.deriveAccount("BTC", "mainnet", {
	addressType: "p2pkh",
});
const segwitAddress = wallet.deriveAccount("BTC", "mainnet", {
	addressType: "p2wpkh",
});
```

### Working with Testnet

```typescript
const wallet = HDWallet.generate();

// Bitcoin testnet
const btcTestnet = wallet.deriveAccount("TEST", "testnet");
console.log("BTC Testnet:", btcTestnet.address);

// Ethereum testnet (Sepolia)
const ethTestnet = wallet.deriveAccount("tSEP", "testnet");
console.log("ETH Testnet:", ethTestnet.address);
```

## Utility Functions

### HDWalletUtils

```typescript
import { HDWalletUtils } from "coinlib-sdk/coinlib-hd";

// Build derivation paths
const btcPath = HDWalletUtils.getBIP44Path(0, 0, 0, 0); // m/44'/0'/0'/0/0
const ethPath = HDWalletUtils.getBIP44Path(60, 0, 0, 0); // m/44'/60'/0'/0/0

// Parse existing paths
const parsed = HDWalletUtils.parseDerivationPath("m/44'/0'/0'/0/0");
console.log(parsed); // { purpose: 44, coinType: 0, account: 0, change: 0, addressIndex: 0 }

// Validate paths
const isValid = HDWalletUtils.isValidDerivationPath("m/44'/0'/0'/0/0");
```

### Mnemonic Functions

```typescript
import { generateMnemonic, validateMnemonic } from "coinlib-sdk/coinlib-hd";

// Generate mnemonic
const mnemonic = generateMnemonic(12, { language: "english" });

// Validate mnemonic
const validation = validateMnemonic(mnemonic);
if (validation.isValid) {
	console.log("Valid mnemonic with", validation.wordCount, "words");
}
```

## Security Best Practices

1. **Store Mnemonics Securely**: Never store mnemonics in plain text or log them in production
2. **Use Hardware Wallets**: For production applications, consider hardware wallet integration
3. **Validate Inputs**: Always validate mnemonic phrases before using them
4. **Secure Key Derivation**: Use proper entropy sources for mnemonic generation
5. **Network Isolation**: Use testnet for development and testing

## Error Handling

```typescript
try {
	const wallet = HDWallet.fromMnemonic("invalid mnemonic");
} catch (error) {
	if (error instanceof MnemonicError) {
		console.log("Mnemonic error:", error.type, error.message);
	}
}

try {
	const account = wallet.deriveAccount("UNKNOWN" as CoinShortcut, "mainnet");
} catch (error) {
	console.log("Unsupported coin:", error.message);
}
```

## TypeScript Support

The library is written in TypeScript and provides full type safety:

```typescript
import { HDWallet, CoinShortcut, NetworkType, AccountInfo, CoinInfo, AddressType } from "coinlib-sdk/coinlib-hd";

// All types are properly exported and documented
const wallet: HDWallet = HDWallet.generate();
const coin: CoinShortcut = "BTC";
const network: NetworkType = "mainnet";
const account: AccountInfo = wallet.deriveAccount(coin, network);
```

## Contributing

Contributions are welcome! Please read our contributing guidelines and submit pull requests to our GitHub repository.

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:

-  GitHub Issues: [Create an issue](https://github.com/amirulnubitel/coinlib-sdk/issues)
-  Documentation: [Full documentation](https://github.com/amirulnubitel/coinlib-sdk)

---

⚠️ **Security Notice**: This library handles private keys and sensitive cryptographic material. Always follow security best practices and never expose private keys or mnemonics in production environments.
