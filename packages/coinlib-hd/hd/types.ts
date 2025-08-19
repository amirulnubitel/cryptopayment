import { MnemonicWordCount, MnemonicLanguage } from "../../coinlib-hd/mnemonic/types";
import type { PaymentType } from "../../coinlib-utxo-lib";
// Import dynamically generated coin shortcuts
export type { CoinShortcut } from "./generated-types";
import { CoinShortcut as CoinShortcuts } from "./generated-types";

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
	shortcut: CoinShortcuts;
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
	coin: CoinShortcuts;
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
	/** Extended public key */
	xpub: string;
	/** Extended private key (if available) */
	xprv?: string;
	/** Destination tag for Ripple (if applicable) */
	destinationTag?: string;
	/** Stake Cardano information */
	stakeData?: {
		enterpriseAddress: string;
		stakeAddress: string;
		stakePrivateKey: string;
		stakePublicKey: string;
		stakeXpub: string;
	};
}

export interface Transaction {
	txid: string;
	hash: string;
}

/**
 * Generated address information for Bitcoin family coins
 */
export interface BitcoinAddressInfo {
	/** The generated address (may be undefined for some payment types in edge cases) */
	address: string | undefined;
	/** Public key in hexadecimal format */
	publicKey: string;
	/** Private key in Wallet Import Format (WIF) */
	privateKey: string;
	/** Extended public key (base58 encoded) */
	xpub: string;
	/** Extended private key (base58 encoded) */
	xprv: string;
}

/**
 * Network validation options
 */
export interface NetworkValidationOptions {
	/** Whether to validate bech32 prefix format */
	validateBech32?: boolean;
	/** Whether to validate magic bytes are in expected ranges */
	validateMagicBytes?: boolean;
}

/**
 * Bitcoin address validation result
 */
export interface BitcoinAddressValidation {
	/** Whether the address is valid */
	isValid: boolean;
	/** Type of address if valid */
	addressType?: PaymentType;
	/** Address format (base58, bech32, cashaddr) */
	format?: "base58" | "bech32" | "cashaddr";
	/** Network type (mainnet/testnet) */
	network?: "mainnet" | "testnet";
	/** Coin-specific details */
	coinSpecific?: {
		/** For Bitcoin Cash: equivalent legacy address */
		legacyAddress?: string;
		/** For Bitcoin Cash: equivalent cashaddr address */
		cashaddrAddress?: string;
	};
}

/**
 * Cardano network configuration
 */
export interface CardanoNetworkConfig {
	networkId: number;
	protocolMagic: number;
	addressPrefix: string;
}

export type AddressTypeStellar = "account" | "contract" | "seed";
export type AddressTypeRipple = "classic" | "x-address";
export type AddressTypeEthereum = "native" | "ERC20";
export type AddressTypeSolana = "System Program" | "Stake Program" | "SPL Token Program" | "BPF Program" | "Config Program" | "Vote Program";
export type AddressTypeCardano = "Base" | "Enterprise" | "Pointer" | "Reward" | "Byron" | "Unknown";

export type AddressTypesCombined = AddressTypeStellar | AddressTypeSolana | AddressTypeRipple | AddressTypeEthereum | AddressTypeCardano | PaymentType;

export interface AddressValidation {
	/** Whether the address is valid */
	isValid: boolean;
	/** Type of address if valid */
	addressType?: AddressTypesCombined;
}
