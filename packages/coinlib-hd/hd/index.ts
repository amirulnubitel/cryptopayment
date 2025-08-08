import { bip32 } from "../../coinlib-utxo-lib";
import type { BIP32Interface } from "../../coinlib-utxo-lib";
import type { CoinShortcut, AddressType, CoinInfo, HDWalletConfig, AccountOptions, DerivedAccountInfo, NetworkType, CoinLookupOptions } from "../hd/types";

// Address generation functions
import { getDerivationPathBitcoin, generateBitcoinAddress } from "./address/bitcoin";
import { getDerivationPathEthereum, generateEthereumAddress } from "./address/ethereum";
import { getDerivationPathSolana, generateSolanaAddress } from "./address/solana";
import { getDerivationPathCardano, generateCardanoAddress } from "./address/cardano";
import { getDerivationPathRipple, generateRippleAddress } from "./address/ripple";
import { getDerivationPathStellar, generateStellarAddress } from "./address/stellar";

// Mnemonic related imports
import * as bip39 from "bip39";
import { generateMnemonic } from "../mnemonic";
import { MnemonicWordCount, MnemonicLanguage } from "../mnemonic/types";

// Coin data
import coinsData from "../files/coins.json";
import ethCoinsData from "../files/coins-eth.json";

/**
 * HD Wallet class for multi-currency support
 */
export class HDWallet {
	private readonly masterNode: BIP32Interface;
	private readonly mnemonic: string;
	private readonly seed: Buffer;
	private readonly passphrase: string;
	private readonly supportedCoins: Map<string, CoinInfo>;

	/**
	 * Create HD Wallet from configuration
	 */
	constructor(config: HDWalletConfig = {}) {
		this.passphrase = config.passphrase || "";

		// Initialize supported coins map
		this.supportedCoins = this.initializeCoinSupport();

		if (config.seed) {
			// Validate seed buffer
			if (!Buffer.isBuffer(config.seed) || config.seed.length < 16) {
				throw new Error("Invalid seed: must be a Buffer with at least 16 bytes");
			}
			this.seed = config.seed;
			this.mnemonic = "";
		} else if (config.mnemonic) {
			// Validate mnemonic
			if (!bip39.validateMnemonic(config.mnemonic)) {
				throw new Error("Invalid mnemonic phrase");
			}
			this.mnemonic = config.mnemonic;
			this.seed = bip39.mnemonicToSeedSync(this.mnemonic, this.passphrase);
		} else {
			// Generate new mnemonic with validation
			const wordCount = config.wordCount || 12;
			if (![12, 24].includes(wordCount)) {
				throw new Error("Invalid word count: must be 12 or 24");
			}
			this.mnemonic = generateMnemonic(wordCount, {
				language: config.language,
				entropy: config.entropy,
			});
			this.seed = bip39.mnemonicToSeedSync(this.mnemonic, this.passphrase);
		}

		// Create master node with error handling
		try {
			this.masterNode = bip32.fromSeed(this.seed);
		} catch (error) {
			throw new Error(`Failed to create master node: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Create HD Wallet from mnemonic
	 */
	static fromMnemonic(mnemonic: string, passphrase: string = "", language: MnemonicLanguage = "english"): HDWallet {
		if (!mnemonic || typeof mnemonic !== "string") {
			throw new Error("Mnemonic must be a non-empty string");
		}
		return new HDWallet({ mnemonic, passphrase, language });
	}

	/**
	 * Create HD Wallet from seed
	 */
	static fromSeed(seed: Buffer): HDWallet {
		if (!Buffer.isBuffer(seed)) {
			throw new Error("Seed must be a Buffer");
		}
		return new HDWallet({ seed });
	}

	/**
	 * Generate new HD Wallet
	 */
	static generate(wordCount: MnemonicWordCount = 12, language: MnemonicLanguage = "english", passphrase: string = ""): HDWallet {
		if (![12, 24].includes(wordCount)) {
			throw new Error("Invalid word count: must be 12 or 24");
		}
		return new HDWallet({ wordCount, language, passphrase });
	}

	/**
	 * Get wallet mnemonic
	 */
	getMnemonic(): string {
		return this.mnemonic;
	}

	/**
	 * Get wallet seed
	 */
	getSeed(): Buffer {
		return this.seed;
	}

	/**
	 * Get master extended private key
	 */
	getMasterPrivateKey(): string {
		return this.masterNode.toBase58();
	}

	/**
	 * Get master extended public key
	 */
	getMasterPublicKey(): string {
		return this.masterNode.neutered().toBase58();
	}

	/**
	 * Get supported coin shortcuts
	 */
	getSupportedCoins(): string[] {
		return Array.from(this.supportedCoins.keys()).sort();
	}

	/**
	 * Get supported coins by network type
	 */
	getSupportedCoinsByNetwork(network: NetworkType = "mainnet"): string[] {
		const isMainnet = network === "mainnet";
		return Array.from(this.supportedCoins.values())
			.filter((coin) => coin.isTestnet !== isMainnet)
			.map((coin) => coin.shortcut)
			.filter((shortcut, index, arr) => arr.indexOf(shortcut) === index) // Remove duplicates
			.sort();
	}

	/**
	 * Get all available networks for a specific coin
	 */
	getAvailableNetworks(coinShortcut: CoinShortcut): NetworkType[] {
		const allCoins = Array.from(this.supportedCoins.values()).filter((coin) => coin.shortcut.toLowerCase() === coinShortcut.toLowerCase());

		const networks: NetworkType[] = [];
		const hasMainnet = allCoins.some((coin) => !coin.isTestnet);
		const hasTestnet = allCoins.some((coin) => coin.isTestnet);

		if (hasMainnet) networks.push("mainnet");
		if (hasTestnet) networks.push("testnet");

		return networks;
	}

	/**
	 * Get coin information by shortcut
	 */
	getCoinInfo(coinShortcut: CoinShortcut, options: CoinLookupOptions = {}): CoinInfo {
		const network = options.network || "mainnet";
		const isTestnet = network === "testnet";
		const key = this.getCoinKey(coinShortcut, isTestnet);

		// Try direct lookup first
		let coinInfo = this.supportedCoins.get(key);

		if (!coinInfo) {
			// Fallback: search through all coins with this shortcut
			const allCoins = Array.from(this.supportedCoins.values()).filter((coin) => coin.shortcut.toLowerCase() === coinShortcut.toLowerCase());

			if (allCoins.length === 0) {
				throw new Error(`Unsupported coin: ${coinShortcut}`);
			}

			// Filter by network type
			const filteredCoins = allCoins.filter((coin) => coin.isTestnet === isTestnet);

			if (filteredCoins.length === 0) {
				throw new Error(`No ${network} version available for coin: ${coinShortcut}`);
			}

			coinInfo = filteredCoins[0];
		}

		return coinInfo;
	}

	/**
	 * Derive account for specific coin
	 */
	deriveAccount(coinShortcut: CoinShortcut, options: AccountOptions = {}): DerivedAccountInfo {
		// Input validation
		if (!coinShortcut || typeof coinShortcut !== "string") {
			throw new Error("Coin shortcut must be a non-empty string");
		}

		const accountIndex = options.accountIndex || 0;
		const addressIndex = options.addressIndex || 0;

		if (accountIndex < 0 || addressIndex < 0) {
			throw new Error("Account and address indices must be non-negative");
		}

		if (accountIndex > 2147483647 || addressIndex > 2147483647) {
			throw new Error("Account and address indices must be within BIP32 hardened range");
		}

		const coinLookupOptions: CoinLookupOptions = {
			network: options.network || "mainnet",
		};
		const coinInfo = this.getCoinInfo(coinShortcut, coinLookupOptions);
		const isChange = options.isChange || false;
		const paymentType: AddressType = options.paymentType || coinInfo.paymentType;

		// Common return object builder with validation
		const buildAccountInfo = (derivationPath: string, addressResult: { address: string | undefined; publicKey: string; privateKey?: string; xpub: string; xprv?: string }, rewardAddress?: string): DerivedAccountInfo => {
			if (!addressResult.address) {
				throw new Error(`Failed to generate address for ${coinShortcut}`);
			}

			return {
				coin: coinShortcut,
				accountIndex,
				addressIndex,
				derivationPath,
				publicKey: addressResult.publicKey,
				privateKey: addressResult.privateKey,
				address: addressResult.address,
				...(rewardAddress && { rewardAddress }),
				xpub: addressResult.xpub,
				xprv: addressResult.xprv,
			};
		};

		try {
			// Handle different payment types
			switch (paymentType) {
				case "ripple": {
					const derivationPath = options.customPath || getDerivationPathRipple(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex);
					const node = this.masterNode.derivePath(derivationPath);
					const addressResult = generateRippleAddress(node);
					return buildAccountInfo(derivationPath, addressResult);
				}

				case "stellar": {
					const derivationPath = options.customPath || getDerivationPathStellar(coinInfo, accountIndex);
					const addressResult = generateStellarAddress(derivationPath, this.seed);
					return buildAccountInfo(derivationPath, addressResult);
				}

				case "solana": {
					const derivationPath = options.customPath || getDerivationPathSolana(coinInfo, accountIndex, addressIndex);
					const addressResult = generateSolanaAddress(derivationPath, this.seed);
					return buildAccountInfo(derivationPath, addressResult);
				}

				case "cardano": {
					const derivationPath = options.customPath || getDerivationPathCardano(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex);
					const entropyHex = bip39.mnemonicToEntropy(this.mnemonic);
					const entropy = Buffer.from(entropyHex, "hex");
					const addressResult = generateCardanoAddress(entropy, accountIndex, addressIndex, coinInfo.isTestnet ? "testnet" : "mainnet");
					return buildAccountInfo(derivationPath, addressResult, addressResult.rewardAddress);
				}

				case "ethereum": {
					const derivationPath = options.customPath || getDerivationPathEthereum(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex);
					const node = this.masterNode.derivePath(derivationPath);
					const addressResult = generateEthereumAddress(node);
					return buildAccountInfo(derivationPath, addressResult);
				}

				case "p2tr": {
					const derivationPath = options.customPath || getDerivationPathBitcoin(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, "p2tr");
					const node = this.masterNode.derivePath(derivationPath);
					const addressResult = generateBitcoinAddress(coinInfo, node, "p2tr");
					return buildAccountInfo(derivationPath, addressResult);
				}

				case "p2wpkh": {
					const derivationPath = options.customPath || getDerivationPathBitcoin(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, "p2wpkh");
					const node = this.masterNode.derivePath(derivationPath);
					const addressResult = generateBitcoinAddress(coinInfo, node, "p2wpkh");
					return buildAccountInfo(derivationPath, addressResult);
				}

				default: {
					// Default to P2PKH for Bitcoin-like coins
					const derivationPath = options.customPath || getDerivationPathBitcoin(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, "p2pkh");
					const node = this.masterNode.derivePath(derivationPath);
					const addressResult = generateBitcoinAddress(coinInfo, node, "p2pkh");
					return buildAccountInfo(derivationPath, addressResult);
				}
			}
		} catch (error) {
			throw new Error(`Failed to derive account for ${coinShortcut}: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Export wallet as JSON
	 */
	export(includePrivateKeys: boolean = false): object {
		const exportData = {
			mnemonic: this.mnemonic,
			masterPublicKey: this.getMasterPublicKey(),
			supportedCoins: this.getSupportedCoins(),
		};

		if (includePrivateKeys) {
			return {
				...exportData,
				masterPrivateKey: this.getMasterPrivateKey(),
				seed: this.seed.toString("hex"),
			};
		}

		return exportData;
	}

	/**
	 * Generate multiple addresses for a specific coin
	 */
	generateAddresses(coinShortcut: CoinShortcut, count: number, options: AccountOptions = {}): DerivedAccountInfo[] {
		if (count <= 0 || count > 100) {
			throw new Error("Address count must be between 1 and 100");
		}

		const addresses: DerivedAccountInfo[] = [];
		const startIndex = options.addressIndex || 0;

		for (let i = 0; i < count; i++) {
			const addressOptions = { ...options, addressIndex: startIndex + i };
			addresses.push(this.deriveAccount(coinShortcut, addressOptions));
		}

		return addresses;
	}

	/**
	 * Check if a coin is supported
	 */
	isCoinSupported(coinShortcut: CoinShortcut, network: NetworkType = "mainnet"): boolean {
		try {
			this.getCoinInfo(coinShortcut, { network });
			return true;
		} catch {
			return false;
		}
	}

	/**
	 * Get wallet fingerprint (first 4 bytes of master public key hash)
	 */
	getFingerprint(): string {
		const masterPublicKey = this.masterNode.publicKey;
		const hash = require("crypto").createHash("ripemd160").update(require("crypto").createHash("sha256").update(masterPublicKey).digest()).digest();
		return hash.slice(0, 4).toString("hex");
	}

	/**
	 * Initialize supported coins from JSON data
	 */
	private initializeCoinSupport(): Map<string, CoinInfo> {
		const coins = new Map<string, CoinInfo>();

		// Process Bitcoin family coins
		for (const [coinKey, coinArray] of Object.entries(coinsData)) {
			for (const coin of coinArray as any[]) {
				// Determine address types and default based on blockchain type
				let paymentType: AddressType = "p2pkh"; // Default to P2PKH
				if (coin.taproot && coin.segwit) paymentType = "p2tr";
				else if (coin.bech32_prefix) paymentType = "p2wpkh";
				else if (coin.address_type_p2sh !== undefined) paymentType = "p2sh";
				else if (coin?.blockchain_link?.type === "ripple") paymentType = "ripple";
				else if (coin?.blockchain_link?.type === "stellar") paymentType = "stellar";
				else if (coin?.blockchain_link?.type === "solana") paymentType = "solana";
				else if (coin?.blockchain_link?.type === "blockfrost") paymentType = "cardano";

				const coinInfo: CoinInfo = {
					blockchain_link: {
						type: coin?.blockchain_link?.type,
						url: coin?.blockchain_link?.url,
					},
					shortcut: coin.coin_shortcut || coin.shortcut,
					name: coin.coin_name || coin.name,
					slip44: coin.slip44,
					isTestnet: coin.is_testnet || false,
					curve: coin.curve_name || "secp256k1",
					paymentType,
					decimals: coin.decimals || 8,
					segwit: coin.segwit,
					taproot: coin.taproot,
					bech32Prefix: coin.bech32_prefix,
					cashAddrPrefix: coin.cashaddr_prefix,
					addressPrefix: coin.address_type,
					scriptPrefix: coin.address_type_p2sh,
					wifPrefix: coin.wif_prefix,
					xpubMagic: coin.xpub_magic,
					xprvMagic: coin.xprv_magic,
				};

				const key = this.getCoinKey(coinInfo.shortcut, coinInfo.isTestnet);
				coins.set(key, coinInfo);
			}
		}

		// Process Ethereum family coins
		for (const [chainKey, chainArray] of Object.entries(ethCoinsData)) {
			for (const chain of chainArray as any[]) {
				const coinInfo: CoinInfo = {
					blockchain_link: {
						type: chain?.blockchain_link?.type,
						url: chain?.blockchain_link?.url,
					},
					shortcut: chain.shortcut,
					type: chain.type,
					tokenAddress: chain.tokenAddress, // For ERC20 tokens addr
					label: chain.label,
					name: chain.name,
					slip44: chain.slip44,
					isTestnet: chain.is_testnet || false,
					curve: "secp256k1",
					paymentType: "ethereum",
					decimals: chain.decimals || 18,
					chainId: chain.chain_id,
				};

				const key = this.getCoinKey(coinInfo.shortcut, coinInfo.isTestnet);
				coins.set(key, coinInfo);
			}
		}
		return coins;
	}

	/**
	 * Get coin key for map lookup
	 */
	private getCoinKey(shortcut: string, isTestnet: boolean = false): string {
		const network = isTestnet ? "testnet" : "mainnet";
		return `${shortcut.toLowerCase()}_${network}`;
	}
}

/**
 * Utility functions for HD wallet operations
 */
export class HDWalletUtils {
	/**
	 * Validate derivation path format
	 */
	static isValidDerivationPath(path: string): boolean {
		if (!path || typeof path !== "string") return false;
		const pathRegex = /^m(\/\d+'?)*$/;
		return pathRegex.test(path);
	}

	/**
	 * Parse derivation path components
	 */
	static parseDerivationPath(path: string): {
		purpose?: number;
		coinType?: number;
		account?: number;
		change?: number;
		addressIndex?: number;
	} {
		if (!this.isValidDerivationPath(path)) {
			throw new Error("Invalid derivation path format");
		}

		const parts = path.split("/").slice(1); // Remove 'm'
		const result: any = {};

		if (parts.length > 0) result.purpose = parseInt(parts[0].replace("'", ""), 10);
		if (parts.length > 1) result.coinType = parseInt(parts[1].replace("'", ""), 10);
		if (parts.length > 2) result.account = parseInt(parts[2].replace("'", ""), 10);
		if (parts.length > 3) result.change = parseInt(parts[3], 10);
		if (parts.length > 4) result.addressIndex = parseInt(parts[4], 10);

		return result;
	}

	/**
	 * Build derivation path from components with validation
	 */
	static buildDerivationPath(purpose: number, coinType: number, account: number = 0, change: number = 0, addressIndex: number = 0): string {
		// Validate inputs
		if (!Number.isInteger(purpose) || purpose < 0 || purpose > 2147483647) {
			throw new Error("Invalid purpose: must be a non-negative integer within BIP32 range");
		}
		if (!Number.isInteger(coinType) || coinType < 0 || coinType > 2147483647) {
			throw new Error("Invalid coin type: must be a non-negative integer within BIP32 range");
		}
		if (!Number.isInteger(account) || account < 0 || account > 2147483647) {
			throw new Error("Invalid account: must be a non-negative integer within BIP32 range");
		}
		if (!Number.isInteger(change) || change < 0 || change > 1) {
			throw new Error("Invalid change: must be 0 (external) or 1 (internal)");
		}
		if (!Number.isInteger(addressIndex) || addressIndex < 0 || addressIndex > 2147483647) {
			throw new Error("Invalid address index: must be a non-negative integer within BIP32 range");
		}

		return `m/${purpose}'/${coinType}'/${account}'/${change}/${addressIndex}`;
	}

	/**
	 * Get standard BIP44 path for coin
	 */
	static getBIP44Path(slip44: number, account: number = 0, change: number = 0, addressIndex: number = 0): string {
		return this.buildDerivationPath(44, slip44, account, change, addressIndex);
	}

	/**
	 * Get standard BIP49 path for coin (SegWit in P2SH)
	 */
	static getBIP49Path(slip44: number, account: number = 0, change: number = 0, addressIndex: number = 0): string {
		return this.buildDerivationPath(49, slip44, account, change, addressIndex);
	}

	/**
	 * Get standard BIP84 path for coin (Native SegWit)
	 */
	static getBIP84Path(slip44: number, account: number = 0, change: number = 0, addressIndex: number = 0): string {
		return this.buildDerivationPath(84, slip44, account, change, addressIndex);
	}

	/**
	 * Get standard BIP86 path for coin (Taproot)
	 */
	static getBIP86Path(slip44: number, account: number = 0, change: number = 0, addressIndex: number = 0): string {
		return this.buildDerivationPath(86, slip44, account, change, addressIndex);
	}

	/**
	 * Validate mnemonic phrase
	 */
	static validateMnemonic(mnemonic: string): boolean {
		if (!mnemonic || typeof mnemonic !== "string") return false;
		return bip39.validateMnemonic(mnemonic);
	}

	/**
	 * Get entropy strength from mnemonic word count
	 */
	static getEntropyStrength(wordCount: number): number {
		switch (wordCount) {
			case 12:
				return 128;
			case 24:
				return 256;
			default:
				throw new Error("Invalid word count: must be 12 or 24");
		}
	}

	/**
	 * Check if derivation path is hardened at all levels
	 */
	static isHardenedPath(path: string): boolean {
		if (!this.isValidDerivationPath(path)) return false;
		const parts = path.split("/").slice(1); // Remove 'm'
		return parts.every((part) => part.endsWith("'"));
	}
}

// Export utility instances
export const hdWalletUtils = new HDWalletUtils();

// Export default HD wallet class
export default HDWallet;
