import { bip32, payments } from "../../coinlib-utxo-lib";
import { sha256, ripemd160 } from "../../coinlib-utxo-lib/crypto";
import type { BIP32Interface, Network } from "../../coinlib-utxo-lib";
import type { Payment } from "../../coinlib-utxo-lib/types";
import type { CoinShortcut, AddressType, CoinInfo, HDWalletConfig, AccountOptions, DerivedAccountInfo, NetworkType, CoinLookupOptions } from "../hd/types";

import * as bip39 from "bip39";

import { generateMnemonic } from "../mnemonic";
import { MnemonicWordCount, MnemonicLanguage } from "../mnemonic/types";

// Import coin data
import coinsData from "../files/coins.json";
import ethCoinsData from "../files/coins-eth.json";

// Import address generation utilities
import * as ethUtil from "ethereumjs-util";

// ripple
import baseX from "base-x";

// stellar and solana
import { derivePath, getPublicKey } from "ed25519-hd-key";
import { Keypair as StellarKeypair } from "@stellar/stellar-sdk";
import { Keypair as SolanaKeypair } from "@solana/web3.js";

// cardano
import * as CSL from "@emurgo/cardano-serialization-lib-nodejs";

//bitcoin cash
import * as bchaddrjs from "bchaddrjs";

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
			// Use provided seed
			this.seed = config.seed;
			this.mnemonic = "";
		} else if (config.mnemonic) {
			this.mnemonic = config.mnemonic;
			this.seed = bip39.mnemonicToSeedSync(this.mnemonic, this.passphrase);
		} else {
			// Generate new mnemonic
			this.mnemonic = generateMnemonic(config.wordCount || 12, {
				language: config.language,
				entropy: config.entropy,
			});
			this.seed = bip39.mnemonicToSeedSync(this.mnemonic, this.passphrase);
		}

		// Create master node
		this.masterNode = bip32.fromSeed(this.seed);
	}

	/**
	 * Create HD Wallet from mnemonic
	 */
	static fromMnemonic(mnemonic: string, passphrase: string = "", language: MnemonicLanguage = "english"): HDWallet {
		return new HDWallet({ mnemonic, passphrase, language });
	}

	/**
	 * Create HD Wallet from seed
	 */
	static fromSeed(seed: Buffer): HDWallet {
		return new HDWallet({ seed });
	}

	/**
	 * Generate new HD Wallet
	 */
	static generate(wordCount: MnemonicWordCount = 12, language: MnemonicLanguage = "english", passphrase: string = ""): HDWallet {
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
		const coinLookupOptions: CoinLookupOptions = {
			network: options.network || "mainnet",
		};
		const coinInfo = this.getCoinInfo(coinShortcut, coinLookupOptions);
		const accountIndex = options.accountIndex || 0;
		const addressIndex = options.addressIndex || 0;
		const isChange = options.isChange || false;
		const addressType: AddressType = options.addressType || coinInfo.defaultAddressType;

		// Determine derivation path
		let derivationPath: string;
		if (options.customPath) {
			derivationPath = options.customPath;
		} else {
			derivationPath = this.getDerivationPath(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, addressType);
		}

		if (addressType === "stellar" || addressType === "solana") {
			// Derive node
			const node = derivePath(derivationPath, this.seed.toString("hex"));

			// Generate address/private/public
			const { address, publicKey, privateKey } = this.generateAddress(node, coinInfo, addressType);

			const xprv = Buffer.concat([node.key, node.chainCode]);
			const xpub = Buffer.concat([getPublicKey(node.key), node.chainCode]);

			return {
				coin: coinShortcut,
				accountIndex,
				addressIndex,
				derivationPath,
				publicKey,
				privateKey,
				address,
				xpub: xpub.toString("hex"),
				xprv: xprv.toString("hex"),
			};
		} else if (addressType === "cardano") {
			const entropyHex = bip39.mnemonicToEntropy(this.mnemonic);
			const entropy = Buffer.from(entropyHex, "hex");

			const root = CSL.Bip32PrivateKey.from_bip39_entropy(entropy, Buffer.from(""));

			const acct = root
				.derive(0x80000000 + 1852)
				.derive(0x80000000 + 1815)
				.derive(0x80000000 + accountIndex);

			// 4. Get extended public key
			const xpubBytes = acct.to_public().as_bytes(); // 64 bytes

			// 4. Get xprv bytes (private key + chain code)
			const xprvBytes = acct.as_bytes(); // 96 bytes

			// Derive Payment keypair (m/1852'/1815'/0'/0/0)
			const paymentKey = acct.derive(0).derive(addressIndex);
			const paymentPvtKey = paymentKey.to_raw_key();
			const paymentPubKey = paymentPvtKey.to_public();

			// Derive Stake keypair (m/1852'/1815'/0'/2/0)
			const stakeKey = acct.derive(2).derive(addressIndex);
			const stakePvtKey = stakeKey.to_raw_key();
			const stakePubKey = stakePvtKey.to_public();

			// Generate address/private/public
			const { address, rewardAddress, publicKey, privateKey } = this.generateAddress({ paymentPvtKey, stakePvtKey, paymentPubKey, stakePubKey, acct }, coinInfo, addressType);
			return {
				coin: coinShortcut,
				accountIndex,
				addressIndex,
				derivationPath,
				publicKey,
				privateKey,
				address,
				rewardAddress,
				xpub: Buffer.from(xpubBytes).toString("hex"),
				xprv: Buffer.from(xprvBytes).toString("hex"),
			};
		} else {
			// Create keypair from private key
			const node = this.masterNode.derivePath(derivationPath);

			// Generate address/private/public
			const { address, publicKey, privateKey } = this.generateAddress(node, coinInfo, addressType);

			// Get extended keys
			const xprv = node.toBase58();
			const xpub = node.neutered().toBase58();

			return {
				coin: coinShortcut,
				accountIndex,
				addressIndex,
				derivationPath,
				publicKey,
				privateKey,
				address,
				xpub,
				xprv,
			};
		}
	}

	/**
	 * Derive multiple accounts
	 */
	deriveAccounts(coinShortcut: CoinShortcut, count: number = 10, options: AccountOptions = {}): DerivedAccountInfo[] {
		const accounts: DerivedAccountInfo[] = [];

		for (let i = 0; i < count; i++) {
			const accountOptions = {
				...options,
				addressIndex: i,
			};
			accounts.push(this.deriveAccount(coinShortcut, accountOptions));
		}

		return accounts;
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
	 * Initialize supported coins from JSON data
	 */
	private initializeCoinSupport(): Map<string, CoinInfo> {
		const coins = new Map<string, CoinInfo>();

		// Process Bitcoin family coins
		for (const [coinKey, coinArray] of Object.entries(coinsData)) {
			for (const coin of coinArray as any[]) {
				// Determine address types and default based on blockchain type
				let addressTypes: AddressType[];
				let defaultAddressType: AddressType;

				switch (coin.blockchain_link.type) {
					case "ripple":
						addressTypes = ["ripple"];
						defaultAddressType = "ripple";
						break;
					case "stellar":
						addressTypes = ["stellar"];
						defaultAddressType = "stellar";
						break;
					case "blockfrost":
						addressTypes = ["cardano"];
						defaultAddressType = "cardano";
						break;
					case "solana":
						addressTypes = ["solana"];
						defaultAddressType = "solana";
						break;
					case "blockbook":
						addressTypes = this.getAddressTypes(coin);
						defaultAddressType = this.getDefaultAddressType(coin);
						break;
					default:
						// Fallback for unknown types
						addressTypes = [];
						defaultAddressType = undefined;
						break;
				}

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
					addressTypes,
					defaultAddressType,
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
					addressTypes: ["ethereum"],
					defaultAddressType: "ethereum",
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

	/**
	 * Get derivation path for coin
	 */
	private getDerivationPath(coinInfo: CoinInfo, accountIndex: number, change: number, addressIndex: number, addressType: AddressType): string {
		let purpose: number;

		// Determine purpose based on address type
		switch (addressType) {
			case "p2pkh":
				purpose = 44; // BIP44 - Legacy
				break;
			case "p2sh":
				purpose = 49; // BIP49 - SegWit in P2SH
				break;
			case "p2wpkh":
				purpose = 84; // BIP84 - Native SegWit
				break;
			case "p2tr":
				purpose = 86; // BIP86 - Taproot
				break;
			case "cardano":
				purpose = 1852; // BIP86 - Cardano
				break;
			default:
				purpose = 44; // Default to BIP44
				break;
		}
		if (coinInfo.defaultAddressType === "stellar") {
			return `m/${purpose}'/${coinInfo.slip44}'/${accountIndex}'`;
		} else if (coinInfo.defaultAddressType === "solana") {
			return `m/${purpose}'/${coinInfo.slip44}'/${accountIndex}'/${addressIndex}'`;
		} else {
			return `m/${purpose}'/${coinInfo.slip44}'/${accountIndex}'/${change}/${addressIndex}`;
		}
	}

	/**
	 * Generate address for derived node
	 */
	private generateAddress(node: BIP32Interface | any, coinInfo: CoinInfo, addressType: AddressType): { address: string; rewardAddress?: string; publicKey: string; privateKey: string } {
		switch (addressType) {
			case "ethereum":
				return this.generateEthereumAddress(node);

			case "p2pkh":
			case "p2sh":
			case "p2wpkh":
			case "p2tr":
				return this.generateBitcoinAddress(node, coinInfo, addressType);

			case "ripple":
				return this.generateRippleAddress(node);

			case "stellar":
				return this.generateStellarAddress(node);

			case "cardano":
				return this.generateCardanoAddress(node);

			case "solana":
				return this.generateSolanaAddress(node);

			default:
				// Default fallback - return public key as hex
				return {
					address: "",
					publicKey: "",
					privateKey: "",
				};
		}
	}

	/**
	 * Generate Ethereum-style address (0x...)
	 */
	private generateEthereumAddress(node: BIP32Interface): { address: string; publicKey: string; privateKey: string } {
		const uncompressedPublicKey = ethUtil.importPublic(Buffer.from(node.publicKey)); // decompress
		const addressBuffer = ethUtil.pubToAddress(uncompressedPublicKey);
		const address = ethUtil.toChecksumAddress("0x" + addressBuffer.toString("hex"));
		const publicKey = "0x" + node.publicKey.toString("hex");
		const privateKey = "0x" + node.privateKey?.toString("hex");
		return { address, publicKey, privateKey };
	}

	/**
	 * Generate Bitcoin family address
	 */
	private generateBitcoinAddress(node: BIP32Interface, coinInfo: CoinInfo, addressType: AddressType): { address: string; publicKey: string; privateKey: string } {
		const network = this.getBitcoinNetwork(coinInfo);
		const publicKey = node.publicKey;

		let payment: Payment;
		switch (addressType) {
			case "p2pkh":
				// Legacy address (1...)
				payment = payments.p2pkh({ pubkey: publicKey, network });
				break;

			case "p2sh":
				// Script hash address (3...)
				const p2wpkh = payments.p2wpkh({ pubkey: publicKey, network });
				payment = payments.p2sh({ redeem: p2wpkh, network });
				break;

			case "p2wpkh":
				// Native SegWit address (bc1...)
				payment = payments.p2wpkh({ pubkey: publicKey, network });
				break;

			case "p2tr":
				// Taproot address (bc1p...)
				// Note: Taproot requires different key derivation, this is simplified
				if (publicKey.length === 33) {
					// Use x-only public key for taproot
					const xOnlyPubkey = publicKey.subarray(1);
					payment = payments.p2tr({
						pubkey: xOnlyPubkey,
						network,
					});
				} else {
					throw new Error("Invalid public key for Taproot address");
				}
				break;

			default:
				throw new Error(`Unsupported Bitcoin address type: ${addressType}`);
		}

		if (!payment.address) {
			throw new Error(`Failed to ${coinInfo.name} generate address`);
		}

		// Handle Bitcoin Cash address format
		if (coinInfo.cashAddrPrefix && (addressType === "p2pkh" || addressType === "p2sh")) {
			try {
				return {
					address: bchaddrjs.toCashAddress(payment.address),
					publicKey: node.publicKey.toString("hex"),
					privateKey: node.toWIF(),
				};
			} catch (e) {
				// Fall back to legacy format if cash address conversion fails
				return {
					address: payment.address,
					publicKey: node.publicKey.toString("hex"),
					privateKey: node.toWIF(),
				};
			}
		}

		return {
			address: payment.address,
			publicKey: node.publicKey.toString("hex"),
			privateKey: node.toWIF(),
		};
	}

	/**
	 * Generate Ripple family address
	 */
	private generateRippleAddress(node: BIP32Interface): { address: string; publicKey: string; privateKey: string } {
		const hexKey = Buffer.from(node.publicKey).toString("hex").toUpperCase();
		const pubkeyBuffer = Buffer.from(hexKey, "hex");

		// // SHA256 + RIPEMD160
		const sha256s = sha256(pubkeyBuffer);
		const ripemd160s = ripemd160(sha256s);

		// // Add Ripple version prefix (0x00)
		const payload = Buffer.concat([Buffer.from([0x00]), ripemd160s]);

		// // Double SHA256 for checksum
		const checksum = sha256(sha256(payload)).slice(0, 4);
		const base58 = baseX("rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz");
		return {
			address: base58.encode(Buffer.concat([payload, checksum])),
			publicKey: node.publicKey.toString("hex"),
			privateKey: node.privateKey?.toString("hex") || "",
		};
	}

	/**
	 * Generate Stellar address (G...)
	 */
	private generateStellarAddress(node: any): { address: string; privateKey: string; publicKey: string } {
		const keypair = StellarKeypair.fromRawEd25519Seed(node.key);
		return {
			address: keypair.publicKey(),
			privateKey: keypair.secret(),
			publicKey: keypair.publicKey(),
		};
	}

	/**
	 * Generate Cardano address (addr...)
	 */
	private generateCardanoAddress(node: any): { address: string; rewardAddress?: string; privateKey: string; publicKey: string } {
		const networkId = CSL.NetworkInfo.mainnet().network_id();
		const paymentCred = CSL.Credential.from_keyhash(node.paymentPubKey.hash());
		const stakeCred = CSL.Credential.from_keyhash(node.stakePubKey.hash());
		const rewardAddress = CSL.RewardAddress.new(networkId, stakeCred).to_address().to_bech32();
		const address = CSL.BaseAddress.new(networkId, paymentCred, stakeCred).to_address().to_bech32();
		return {
			address,
			rewardAddress,
			privateKey: Buffer.from(node.paymentPvtKey.as_bytes()).toString("hex"),
			publicKey: Buffer.from(node.paymentPubKey.as_bytes()).toString("hex"),
		};
	}

	/**
	 * Generate Solana address
	 */
	private generateSolanaAddress(node: any): { address: string; privateKey: string; publicKey: string } {
		const keypair = SolanaKeypair.fromSeed(node.key);
		return {
			address: keypair.publicKey.toBase58(),
			privateKey: Buffer.from(keypair.secretKey).toString("base64"),
			publicKey: keypair.publicKey.toString(),
		};
	}

	/**
	 * Get address types for coin
	 */
	private getAddressTypes(coin: any): AddressType[] {
		const types: AddressType[] = ["p2pkh"];

		if (coin.address_type_p2sh !== undefined) {
			types.push("p2sh");
		}

		if (coin.segwit) {
			types.push("p2wpkh");
		}

		if (coin.taproot) {
			types.push("p2tr");
		}

		return types;
	}

	/**
	 * Get default address type for coin
	 */
	private getDefaultAddressType(coin: any): AddressType {
		if (coin.taproot) return "p2tr";
		if (coin.segwit) return "p2wpkh";
		return "p2pkh";
	}

	/**
	 * Get Bitcoin network object for bitcoinjs-lib
	 */
	getBitcoinNetwork(coinInfo: CoinInfo): Network {
		// Define network configurations based on coin info
		const baseNetwork: Network = {
			messagePrefix: `${coinInfo.name} Signed Message:\n`,
			bech32: coinInfo.bech32Prefix || "",
			bip32: {
				public: coinInfo.xpubMagic || (coinInfo.isTestnet ? 0x043587cf : 0x0488b21e),
				private: coinInfo.xprvMagic || (coinInfo.isTestnet ? 0x04358394 : 0x0488ade4),
			},
			pubKeyHash: coinInfo.addressPrefix ?? (coinInfo.isTestnet ? 0x6f : 0x00),
			scriptHash: coinInfo.scriptPrefix ?? (coinInfo.isTestnet ? 0xc4 : 0x05),
			wif: coinInfo.wifPrefix ?? (coinInfo.isTestnet ? 0xef : 0x80),
		};

		return baseNetwork;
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

		if (parts.length > 0) result.purpose = parseInt(parts[0].replace("'", ""));
		if (parts.length > 1) result.coinType = parseInt(parts[1].replace("'", ""));
		if (parts.length > 2) result.account = parseInt(parts[2].replace("'", ""));
		if (parts.length > 3) result.change = parseInt(parts[3]);
		if (parts.length > 4) result.addressIndex = parseInt(parts[4]);

		return result;
	}

	/**
	 * Build derivation path from components
	 */
	static buildDerivationPath(purpose: number, coinType: number, account: number = 0, change: number = 0, addressIndex: number = 0): string {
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
}

// Export utility instances
export const hdWalletUtils = new HDWalletUtils();

// Export default HD wallet class
export default HDWallet;
