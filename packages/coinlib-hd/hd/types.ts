import { MnemonicWordCount, MnemonicLanguage } from "../../coinlib-hd/mnemonic/types";

/**
 * Supported coin shortcuts
 */

export type CoinShortcut =
	// Bitcoin family
	| "BTC"
	| "LTC"
	| "BCH"
	| "DOGE"
	| "ZEC"
	| "MONA"
	| "GRS"
	| "FJC"
	| "RITO"
	| "SYS"
	// Ethereum family
	| "ETH"
	| "ETC"
	| "BSC"
	| "ARB"
	| "OP"
	| "POL"
	| "BASE"
	// Ethereum erc20 tokens
	| "USDT"
	| "USDC"
	| "WETH"
	| "WBTC"
	| "UNI"
	| "LINK"
	| "DAI"
	| "AAVE"
	| "MKR"
	| "CRV"
	| "COMP"
	| "MATIC"
	| "LDO"
	| "FRAX"
	| "GRT"
	| "1INCH"
	| "PEPE"
	| "SHIB"
	| "APE"
	| "SAND"
	| "MANA"
	| "ENS"
	| "USDE"
	| "PYTH"
	| "FXS"
	| "SUSHI"
	| "SNX"
	| "BAL"
	| "YFI"
	| "ZRX"
	| "BLUR"
	| "PENDLE"
	| "EIGEN"
	// Other major coins
	| "XRP"
	| "XLM"
	| "ADA"
	| "SOL";

/**
 * Address types for different cryptocurrencies
 */
export type AddressType =
	| undefined
	| "p2pkh" // Legacy (1...)
	| "p2sh" // Script hash (3...)
	| "p2wpkh" // Native SegWit (bc1...)
	| "p2tr" // Taproot (bc1p...)
	| "ethereum" // Ethereum style (0x...)
	| "ripple" // Ripple style (r...)
	| "stellar" // Stellar style (G...)
	| "cardano" // Cardano style
	| "solana"; // Solana style

/**
 * Coin information interface
 */
export interface CoinInfo {
	blockchain_link: {
		type: string;
		url: string[];
	};
	type?: string;
	label?: string;
	tokenAddress?: string; // For ERC20 tokens addr
	shortcut: string;
	name: string;
	slip44: number;
	isTestnet: boolean;
	curve: string;
	/** Payment type to generate */
	paymentType?: AddressType;
	decimals: number;
	segwit?: boolean;
	taproot?: boolean;
	bech32Prefix?: string;
	cashAddrPrefix?: string;
	// Network-specific parameters
	addressPrefix?: number;
	scriptPrefix?: number;
	wifPrefix?: number;
	xpubMagic?: number;
	xprvMagic?: number;
	// Ethereum-specific
	chainId?: number;
}

/**
 * Network types for blockchain support
 */
export type NetworkType = "mainnet" | "testnet";

/**
 * Coin lookup options
 */
export interface CoinLookupOptions {
	/** Network type to use (mainnet or testnet) */
	network?: NetworkType;
	/** Prefer specific coin if multiple entries exist */
	preferred?: boolean;
}

/**
 * HD wallet configuration options
 */
export interface HDWalletConfig {
	/** Mnemonic phrase for the wallet */
	mnemonic?: string;
	/** Seed buffer (alternative to mnemonic) */
	seed?: Buffer;
	/** Passphrase for BIP39 seed generation */
	passphrase?: string;
	/** Language for mnemonic generation */
	language?: MnemonicLanguage;
	/** Custom entropy for mnemonic generation */
	entropy?: Buffer;
	/** Number of words in mnemonic phrase */
	wordCount?: MnemonicWordCount;
}

/**
 * Account derivation options
 */
export interface AccountOptions {
	/** Account index (default: 0) */
	accountIndex?: number;
	/** Address index (default: 0) */
	addressIndex?: number;
	/** Change address flag (default: false - external addresses) */
	isChange?: boolean;
	/** Custom derivation path */
	customPath?: string;
	/** Payment type to generate */
	paymentType?: AddressType;
	/** Network type (mainnet or testnet) */
	network?: NetworkType;
}

/**
 * Derived account information
 */
export interface DerivedAccountInfo {
	coin: CoinShortcut;
	/** Account index */
	accountIndex: number;
	/** Address index */
	addressIndex: number;
	/** Full derivation path */
	derivationPath: string;
	/** Public key */
	publicKey: Buffer | string;
	/** Private key (if available) */
	privateKey?: Buffer | string;
	/** Address */
	address: string | undefined;
	/** Reward address (if applicable, e.g., Cardano) */
	rewardAddress?: string;
	/** Extended public key */
	xpub: string;
	/** Extended private key (if available) */
	xprv?: string;
}
