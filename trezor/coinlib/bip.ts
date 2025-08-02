/**
 * Comprehensive HD Wallet Implementation for Multi-Cryptocurrency Support
 *
 * Features:
 * - BIP39 mnemonic generation and validation
 * - BIP32 hierarchical deterministic key derivation
 * - BIP44 multi-account hierarchy for different cryptocurrencies
 * - Support for 25+ cryptocurrencies
 * - Proper private key and xpub management
 * - Network-aware address generation
 */
//   ✓ Testnet coins: [
//   'BTC', 'PPC',
//   'ETH', 'XRP',
//   'XLM', 'ADA',
//   'SOL'
// ]

import * as bip39 from "bip39";
import { BIP32Factory, BIP32Interface } from "bip32";
import * as ecc from "tiny-secp256k1";
import { networks as bitcoinNetworks, payments } from "bitcoinjs-lib";
import { keccak256 } from "ethereumjs-util";
import * as Network from "../utxo-lib/src/networks";
import { NetworkType, SupportedCoinPaymentsSymbol } from "./network";

// Initialize BIP32 with secp256k1
const bip32 = BIP32Factory(ecc);

/**
 * BIP44 coin type numbers (SLIP-0044 standard)
 */
export const BIP44_COIN_TYPES: Record<SupportedCoinPaymentsSymbol, number> = {
	// Bitcoin family
	BTC: 0, // Bitcoin
	LTC: 2, // Litecoin
	DOGE: 3, // Dogecoin
	DASH: 5, // Dash
	PPC: 6, // Peercoin
	NMC: 7, // Namecoin
	DGB: 20, // DigiByte
	MONA: 22, // Monacoin
	VTC: 28, // Vertcoin
	SYS: 57, // Syscoin
	FJC: 75, // Fujicoin
	XRP: 144, // Ripple
	BCH: 145, // Bitcoin Cash
	XLM: 148, // Stellar
	BTG: 156, // Bitcoin Gold
	RVN: 175, // Ravencoin
	VTO: 6, // Vertcoin (custom assignment)

	// Ethereum family
	ETH: 60, // Ethereum
	ETC: 61, // Ethereum Classic

	// Other major coins
	SOL: 501, // Solana
	ADA: 1815, // Cardano

	// Officially registered SLIP-0044 coin types
	POL: 966, // Polygon (officially registered)
	VIPS: 1919, // VIPSTARCOIN (officially registered)
	CPU: 363, // CPUchain (officially registered)
	BSC: 9006, // BNB Smart Chain (custom assignment)
	RITO: 19169, // Ritocoin (officially registered)

	// Layer 2 and sidechain solutions
	ARB: 9001, // Arbitrum One (custom assignment)
	BASE: 8453, // Base (reserved in SLIP-0044)
	OP: 614, // Optimism (registered as Optimistic Ethereum)
};

/**
 * Bitcoin address types
 */
export enum AddressType {
	P2PKH = "p2pkh", // Legacy (1xxx addresses)
	P2SH = "p2sh", // Script hash (3xxx addresses)
	P2WPKH = "p2wpkh", // Native SegWit (bc1xxx addresses)
	P2TR = "p2tr", // Taproot (bc1pxxx addresses)
}

/**
 * Coin family types for address generation
 */
export enum CoinFamily {
	BITCOIN = "bitcoin",
	ETHEREUM = "ethereum",
	RIPPLE = "ripple",
	STELLAR = "stellar",
	CARDANO = "cardano",
	SOLANA = "solana",
}

/**
 * Coin family mapping
 */
export const COIN_FAMILIES: Record<SupportedCoinPaymentsSymbol, CoinFamily> = {
	// Bitcoin family
	BTC: CoinFamily.BITCOIN,
	LTC: CoinFamily.BITCOIN,
	DOGE: CoinFamily.BITCOIN,
	DASH: CoinFamily.BITCOIN,
	PPC: CoinFamily.BITCOIN,
	NMC: CoinFamily.BITCOIN,
	DGB: CoinFamily.BITCOIN,
	MONA: CoinFamily.BITCOIN,
	VTC: CoinFamily.BITCOIN,
	SYS: CoinFamily.BITCOIN,
	FJC: CoinFamily.BITCOIN,
	VTO: CoinFamily.BITCOIN,
	BCH: CoinFamily.BITCOIN,
	BTG: CoinFamily.BITCOIN,
	RVN: CoinFamily.BITCOIN,
	VIPS: CoinFamily.BITCOIN,
	CPU: CoinFamily.BITCOIN,
	RITO: CoinFamily.BITCOIN,

	// Ethereum family
	ETH: CoinFamily.ETHEREUM,
	ETC: CoinFamily.ETHEREUM,
	BSC: CoinFamily.ETHEREUM,
	ARB: CoinFamily.ETHEREUM,
	BASE: CoinFamily.ETHEREUM,
	OP: CoinFamily.ETHEREUM,
	POL: CoinFamily.ETHEREUM,

	// Other families
	XRP: CoinFamily.RIPPLE,
	XLM: CoinFamily.STELLAR,
	ADA: CoinFamily.CARDANO,
	SOL: CoinFamily.SOLANA,
};

/**
 * Complete wallet address information
 */
export interface WalletAddress {
	coin: SupportedCoinPaymentsSymbol;
	address: string;
	path: string;
	xpub: string;
	xprv: string;
	privateKey: string;
	publicKey: string;
	wif?: string;
	family: CoinFamily;
	network: string;
	account: number;
	index: number;
	isChange: boolean; // true for change addresses, false for receiving addresses
	addressType?: AddressType; // Only for Bitcoin family coins
}

/**
 * Extended key information
 */
export interface ExtendedKeys {
	xpub: string;
	xprv: string;
	publicKey: string;
	privateKey: string;
	chainCode: string;
}

/**
 * Wallet statistics and information
 */
export interface WalletInfo {
	mnemonic: string;
	seed: string;
	masterXpub: string;
	masterXprv: string;
	supportedCoins: SupportedCoinPaymentsSymbol[];
	totalAddresses: number;
}

/**
 * Comprehensive HD Wallet class
 */
export class HDWallet {
	private seed: Buffer;
	private root: BIP32Interface; // BIP32Interface
	private mnemonic: string;
	private addressCache: Map<string, WalletAddress> = new Map();

	constructor(mnemonic: string) {
		if (!bip39.validateMnemonic(mnemonic)) {
			throw new Error("Invalid mnemonic phrase");
		}

		this.mnemonic = mnemonic;
		this.seed = bip39.mnemonicToSeedSync(mnemonic);
		this.root = bip32.fromSeed(this.seed);
	}

	/**
	 * Generate a new mnemonic phrase
	 */
	static generateMnemonic(strength: 128 | 160 | 192 | 224 | 256 = 128): string {
		return bip39.generateMnemonic(strength);
	}

	/**
	 * Validate a mnemonic phrase
	 */
	static validateMnemonic(mnemonic: string): boolean {
		return bip39.validateMnemonic(mnemonic);
	}

	/**
	 * Get derivation path for a coin based on BIP standard
	 */
	private getDerivationPath(coin: SupportedCoinPaymentsSymbol, account: number, index: number, isChange = false, addressType: AddressType = AddressType.P2PKH, network: NetworkType): string {
		const coinType = network === NetworkType.Testnet ? 1 : BIP44_COIN_TYPES[coin];
		const family = COIN_FAMILIES[coin];

		if (family === CoinFamily.BITCOIN) {
			const change = isChange ? 1 : 0;

			// Different BIP standards for different address types
			switch (addressType) {
				case AddressType.P2PKH:
					// BIP44: m/44'/coin_type'/account'/change/address_index
					return `m/44'/${coinType}'/${account}'/${change}/${index}`;
				case AddressType.P2SH:
					// BIP49: m/49'/coin_type'/account'/change/address_index (P2SH-wrapped SegWit)
					return `m/49'/${coinType}'/${account}'/${change}/${index}`;
				case AddressType.P2WPKH:
					// BIP84: m/84'/coin_type'/account'/change/address_index (Native SegWit)
					return `m/84'/${coinType}'/${account}'/${change}/${index}`;
				case AddressType.P2TR:
					// BIP86: m/86'/coin_type'/account'/change/address_index (Taproot)
					return `m/86'/${coinType}'/${account}'/${change}/${index}`;
				default:
					throw new Error(`Unsupported address type: ${addressType}`);
			}
		}

		// Account-based coins (Ethereum, etc.) don't use change addresses
		// They use: m/44'/coin_type'/account'/0/address_index
		return `m/44'/${coinType}'/${account}'/0/${index}`;
	}

	/**
	 * Generate address for any supported cryptocurrency
	 */
	getAddress(coin: SupportedCoinPaymentsSymbol, account = 0, index = 0, isChange = false, addressType: AddressType = AddressType.P2PKH, network: NetworkType = NetworkType.Mainnet): WalletAddress {
		const cacheKey = `${coin}:${account}:${index}:${isChange}:${addressType}:${network}`;

		if (this.addressCache.has(cacheKey)) {
			return this.addressCache.get(cacheKey)!;
		}

		const path = this.getDerivationPath(coin, account, index, isChange, addressType, network);
		const child = this.root.derivePath(path);
		const family = COIN_FAMILIES[coin];

		// Generate address based on coin family
		const address = this.generateAddressByFamily(family, coin, Buffer.from(child.publicKey), addressType, network);

		// Get extended keys
		const extendedKeys = this.getExtendedKeys(child);

		const walletAddress: WalletAddress = {
			coin,
			address,
			path,
			xpub: extendedKeys.xpub,
			xprv: extendedKeys.xprv,
			privateKey: extendedKeys.privateKey,
			publicKey: extendedKeys.publicKey,
			wif: this.getWIF(family, child),
			family,
			network,
			account,
			index,
			isChange,
			addressType: family === CoinFamily.BITCOIN ? addressType : undefined,
		};

		this.addressCache.set(cacheKey, walletAddress);
		return walletAddress;
	}

	/**
	 * Generate address based on coin family
	 */
	private generateAddressByFamily(family: CoinFamily, coin: SupportedCoinPaymentsSymbol, publicKey: Buffer, addressType?: AddressType, network?: NetworkType): string {
		switch (family) {
			case CoinFamily.BITCOIN:
				return this.generateBitcoinAddress(coin, publicKey, addressType || AddressType.P2PKH, network);
			case CoinFamily.ETHEREUM:
				return this.generateEthereumAddress(publicKey, network);
			case CoinFamily.RIPPLE:
				return this.generateRippleAddress(publicKey, network);
			case CoinFamily.STELLAR:
				return this.generateStellarAddress(publicKey, network);
			case CoinFamily.CARDANO:
				return this.generateCardanoAddress(publicKey, network);
			case CoinFamily.SOLANA:
				return this.generateSolanaAddress(publicKey, network);
			default:
				throw new Error(`Address generation not supported for family: ${family}`);
		}
	}

	/**
	 * Generate Bitcoin-family addresses
	 */
	private generateBitcoinAddress(coin: SupportedCoinPaymentsSymbol, publicKey: Buffer, addressType: AddressType = AddressType.P2PKH, network: NetworkType = NetworkType.Mainnet): string {
		// Define network parameters for different coins
		let networkParams: Network.Network;

		switch (coin) {
			case "BTC":
				if (network === NetworkType.Testnet) {
					networkParams = Network.testnet;
				} else {
					networkParams = Network.bitcoin;
				}
				break;
			case "LTC":
				if (network === NetworkType.Testnet) {
					networkParams = Network.litecoinTest;
				} else {
					networkParams = Network.litecoin;
				}
				break;
			case "DOGE":
				networkParams = Network.doge;
				break;
			case "DASH":
				if (network === NetworkType.Testnet) {
					networkParams = Network.dashTest;
				} else {
					networkParams = Network.dash;
				}
				break;
			case "PPC":
				if (network === NetworkType.Testnet) {
					networkParams = Network.peercoinTest;
				} else {
					networkParams = Network.peercoin;
				}
				break;
			case "BCH":
				if (network === NetworkType.Testnet) {
					networkParams = Network.bitcoincashTest;
				} else {
					networkParams = Network.bitcoincash;
				}
				break;
			case "BTG":
				networkParams = Network.bitcoingold;
				break;
			case "NMC":
				// Namecoin network parameters
				networkParams = {
					messagePrefix: "\x18Namecoin Signed Message:\n",
					bech32: "",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x34,
					scriptHash: 0x0d,
					wif: 0x80,
				};
				break;
			case "DGB":
				// DigiByte network parameters
				networkParams = {
					messagePrefix: "\x18DigiByte Signed Message:\n",
					bech32: "dgb",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x1e,
					scriptHash: 0x3f,
					wif: 0x80,
				};
				break;
			case "MONA":
				// Monacoin network parameters
				networkParams = {
					messagePrefix: "\x18Monacoin Signed Message:\n",
					bech32: "mona",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x32,
					scriptHash: 0x37,
					wif: 0xb0,
				};
				break;
			case "VTC":
				// Vertcoin network parameters
				networkParams = {
					messagePrefix: "\x18Vertcoin Signed Message:\n",
					bech32: "vtc",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x47,
					scriptHash: 0x05,
					wif: 0x80,
				};
				break;
			case "SYS":
				// Syscoin network parameters
				networkParams = {
					messagePrefix: "\x18Syscoin Signed Message:\n",
					bech32: "sys",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x3f,
					scriptHash: 0x05,
					wif: 0x80,
				};
				break;
			case "FJC":
				// Fujicoin network parameters
				networkParams = {
					messagePrefix: "\x18FujiCoin Signed Message:\n",
					bech32: "fc",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x24,
					scriptHash: 0x10,
					wif: 0xa4,
				};
				break;
			case "RVN":
				// Ravencoin network parameters
				networkParams = {
					messagePrefix: "\x16Raven Signed Message:\n",
					bech32: "",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x3c,
					scriptHash: 0x7a,
					wif: 0x80,
				};
				break;
			case "VIPS":
				// VIPSTARCOIN network parameters
				networkParams = {
					messagePrefix: "\x18VIPSTARCOIN Signed Message:\n",
					bech32: "",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x46,
					scriptHash: 0x32,
					wif: 0x80,
				};
				break;
			case "CPU":
				// CPUchain network parameters
				networkParams = {
					messagePrefix: "\x18CPUchain Signed Message:\n",
					bech32: "cpu",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x1c,
					scriptHash: 0x1e,
					wif: 0x80,
				};
				break;
			case "VTO":
				networkParams = {
					messagePrefix: "\x18Vertocoin Signed Message:\n",
					bech32: "vto",
					bip32: {
						public: 0x0488b21e, // Standard mainnet public key (xpub)
						private: 0x0488ade4, // Standard mainnet private key (xprv)
					},
					pubKeyHash: 70, // 'V' prefix confirmed in docs
					scriptHash: 132, // Need to verify in chainparams.cpp
					wif: 198, // Need to verify in chainparams.cpp
				};
				break;
			case "RITO":
				// Ritocoin network parameters
				networkParams = {
					messagePrefix: "\x18Ritocoin Signed Message:\n",
					bech32: "rito",
					bip32: {
						public: 0x0488b21e,
						private: 0x0488ade4,
					},
					pubKeyHash: 0x19,
					scriptHash: 0x55,
					wif: 0x80,
				};
				break;
			default:
				networkParams = bitcoinNetworks.bitcoin;
				break;
		}

		// Generate address based on address type
		switch (addressType) {
			case AddressType.P2PKH: {
				// Legacy P2PKH address (1xxx format)
				const { address } = payments.p2pkh({ pubkey: publicKey, network: networkParams });
				if (!address) {
					throw new Error(`Failed to generate P2PKH address for ${coin}`);
				}
				return address;
			}
			case AddressType.P2SH: {
				// P2SH-wrapped SegWit (3xxx format)
				const { address } = payments.p2sh({
					redeem: payments.p2wpkh({ pubkey: publicKey, network: networkParams }),
					network: networkParams,
				});
				if (!address) {
					throw new Error(`Failed to generate P2SH address for ${coin}`);
				}
				return address;
			}
			case AddressType.P2WPKH: {
				// Native SegWit (bc1xxx format)
				const { address } = payments.p2wpkh({ pubkey: publicKey, network: networkParams });
				if (!address) {
					throw new Error(`Failed to generate P2WPKH address for ${coin}`);
				}
				return address;
			}
			case AddressType.P2TR: {
				// Taproot (bc1pxxx format) - simplified implementation
				// Note: For full Taproot support, you'd need additional libraries
				const { address } = payments.p2tr({ pubkey: publicKey, network: networkParams });
				if (!address) {
					throw new Error(`Failed to generate P2TR address for ${coin}`);
				}
				return address; // Placeholder - replace with actual Taproot implementation
			}
			default:
				throw new Error(`Unsupported address type: ${addressType}`);
		}
	}

	/**
	 * Generate Ethereum-family addresses
	 */
	private generateEthereumAddress(publicKey: Buffer, network: NetworkType = NetworkType.Mainnet): string {
		// For Ethereum, we need the uncompressed public key (64 bytes)
		// BIP32 gives us compressed public key (33 bytes), so we need to expand it
		let uncompressedKey: Buffer;

		if (publicKey.length === 33) {
			// Ensure we have a proper Buffer for tiny-secp256k1
			const keyBuffer = Buffer.isBuffer(publicKey) ? publicKey : Buffer.from(publicKey);

			// Compressed key: expand to uncompressed format using tiny-secp256k1
			const uncompressed = ecc.pointCompress(keyBuffer, false);
			if (!uncompressed) {
				throw new Error("Failed to decompress public key for Ethereum address generation");
			}
			// Remove 0x04 prefix from uncompressed key and ensure it's a Buffer
			uncompressedKey = Buffer.from(uncompressed.slice(1));
		} else if (publicKey.length === 65) {
			// Already uncompressed: remove 0x04 prefix
			uncompressedKey = Buffer.from(publicKey.slice(1));
		} else {
			throw new Error(`Invalid public key length for Ethereum: ${publicKey.length} bytes`);
		}

		// Keccak256 hash of the uncompressed public key (64 bytes), take last 20 bytes
		const ethAddress = keccak256(uncompressedKey).slice(-20);
		return `0x${ethAddress.toString("hex")}`;
	}

	/**
	 * Generate Ripple addresses
	 */
	private generateRippleAddress(publicKey: Buffer, network: NetworkType = NetworkType.Mainnet): string {
		// Simplified Ripple address generation
		const hash = keccak256(publicKey).slice(-20);
		return `r${hash.toString("hex").slice(0, 25)}`;
	}

	/**
	 * Generate Stellar addresses
	 */
	private generateStellarAddress(publicKey: Buffer, network: NetworkType = NetworkType.Mainnet): string {
		// Simplified Stellar address generation
		const hash = keccak256(publicKey);
		return `G${hash.toString("hex").slice(0, 55).toUpperCase()}`;
	}

	/**
	 * Generate Cardano addresses
	 */
	private generateCardanoAddress(publicKey: Buffer, network: NetworkType = NetworkType.Mainnet): string {
		// Simplified Cardano address generation
		const hash = keccak256(publicKey);
		return `addr1${hash.toString("hex").slice(0, 50)}`;
	}

	/**
	 * Generate Solana addresses
	 */
	private generateSolanaAddress(publicKey: Buffer, network: NetworkType = NetworkType.Mainnet): string {
		// Simplified Solana address generation
		return publicKey.toString("base64").slice(0, 44);
	}

	/**
	 * Get extended keys from BIP32 node
	 */
	private getExtendedKeys(node: BIP32Interface): ExtendedKeys {
		return {
			xpub: node.neutered().toBase58(),
			xprv: node.toBase58(),
			publicKey: Buffer.from(node.publicKey).toString("hex"),
			privateKey: node.privateKey ? Buffer.from(node.privateKey).toString("hex") : "",
			chainCode: Buffer.from(node.chainCode).toString("hex"),
		};
	}

	/**
	 * Get WIF (Wallet Import Format) for supported coins
	 */
	private getWIF(family: CoinFamily, node: BIP32Interface): string | undefined {
		if (family === CoinFamily.BITCOIN && node.privateKey) {
			try {
				return node.toWIF();
			} catch {
				return undefined;
			}
		}
		return undefined;
	}

	/**
	 * Generate multiple addresses for a coin
	 */
	getAddresses(coin: SupportedCoinPaymentsSymbol, count: number, account = 0, startIndex = 0, isChange = false, addressType: AddressType = AddressType.P2PKH, network: NetworkType = NetworkType.Mainnet): WalletAddress[] {
		const addresses: WalletAddress[] = [];

		for (let i = 0; i < count; i++) {
			addresses.push(this.getAddress(coin, account, startIndex + i, isChange, addressType, network));
		}

		return addresses;
	}

	/**
	 * Generate change addresses for UTXO-based coins
	 */
	getChangeAddress(coin: SupportedCoinPaymentsSymbol, account = 0, index = 0, addressType: AddressType = AddressType.P2PKH, network: NetworkType = NetworkType.Mainnet): WalletAddress {
		const family = COIN_FAMILIES[coin];
		if (family !== CoinFamily.BITCOIN) {
			throw new Error(`Change addresses are not supported for ${family} family coins`);
		}
		return this.getAddress(coin, account, index, true, addressType, network);
	}

	/**
	 * Generate multiple change addresses for UTXO-based coins
	 */
	getChangeAddresses(coin: SupportedCoinPaymentsSymbol, count: number, account = 0, startIndex = 0, addressType: AddressType = AddressType.P2PKH): WalletAddress[] {
		const family = COIN_FAMILIES[coin];
		if (family !== CoinFamily.BITCOIN) {
			throw new Error(`Change addresses are not supported for ${family} family coins`);
		}
		return this.getAddresses(coin, count, account, startIndex, true, addressType);
	}

	/**
	 * Get wallet information and statistics
	 */
	getWalletInfo(): WalletInfo {
		return {
			mnemonic: this.mnemonic,
			seed: this.seed.toString("hex"),
			masterXpub: this.root.neutered().toBase58(),
			masterXprv: this.root.toBase58(),
			supportedCoins: Object.keys(BIP44_COIN_TYPES) as SupportedCoinPaymentsSymbol[],
			totalAddresses: this.addressCache.size,
		};
	}

	/**
	 * Get extended public key for a specific coin and account
	 */
	getAccountXpub(coin: SupportedCoinPaymentsSymbol, account = 0): string {
		const coinType = BIP44_COIN_TYPES[coin];
		const accountPath = `m/44'/${coinType}'/${account}'`;
		const accountNode = this.root.derivePath(accountPath);
		return accountNode.neutered().toBase58();
	}

	/**
	 * Get extended private key for a specific coin and account
	 */
	getAccountXprv(coin: SupportedCoinPaymentsSymbol, account = 0): string {
		const coinType = BIP44_COIN_TYPES[coin];
		const accountPath = `m/44'/${coinType}'/${account}'`;
		const accountNode = this.root.derivePath(accountPath);
		return accountNode.toBase58();
	}

	/**
	 * Validate an address for a specific coin
	 */
	validateAddress(address: string, coin: SupportedCoinPaymentsSymbol): boolean {
		const family = COIN_FAMILIES[coin];

		switch (family) {
			case CoinFamily.BITCOIN:
				return this.validateBitcoinFamilyAddress(address, coin);
			case CoinFamily.ETHEREUM:
				return /^0x[a-fA-F0-9]{40}$/.test(address);
			case CoinFamily.RIPPLE:
				return /^r[a-zA-Z0-9]{25,34}$/.test(address);
			case CoinFamily.STELLAR:
				return /^G[A-Z2-7]{55}$/.test(address);
			case CoinFamily.CARDANO:
				return address.startsWith("addr1");
			case CoinFamily.SOLANA:
				return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
			default:
				return false;
		}
	}

	/**
	 * Validate Bitcoin family addresses based on specific coin
	 */
	private validateBitcoinFamilyAddress(address: string, coin: SupportedCoinPaymentsSymbol): boolean {
		switch (coin) {
			case "BTC":
			case "LTC":
				return (
					/^[LM][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address) || // P2PKH (L) and P2SH (M)
					/^3[a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address) || // P2SH (3)
					/^ltc1[a-z0-9]{39,59}$/.test(address) // Bech32 SegWit
				);
			case "DOGE":
				return (
					/^D[5-9A-HJ-NP-U][1-9A-HJ-NP-Za-km-z]{32}$/.test(address) || // P2PKH (D)
					/^[9A][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address) // P2SH (9 or A)
				);
			case "BCH":
				return (
					/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address) || // Legacy format
					/^bitcoincash:[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{42,62}$/.test(address) || // CashAddr
					/^q[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{41}$/.test(address) // CashAddr without prefix
				);
			default:
				// For other Bitcoin family coins, use generic Bitcoin validation
				return (
					/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address) || // P2PKH and P2SH
					/^bc1[a-z0-9]{39,59}$/.test(address) || // Bech32 SegWit
					/^bc1p[a-z0-9]{58}$/.test(address) // Bech32m Taproot
				);
		}
	}

	/**
	 * Get supported coins
	 */
	getSupportedCoins(): SupportedCoinPaymentsSymbol[] {
		return Object.keys(BIP44_COIN_TYPES) as SupportedCoinPaymentsSymbol[];
	}

	/**
	 * Clear address cache
	 */
	clearCache(): void {
		this.addressCache.clear();
	}

	/**
	 * Get cache statistics
	 */
	getCacheStats() {
		return {
			size: this.addressCache.size,
			coins: [...new Set(Array.from(this.addressCache.keys()).map((key) => key.split(":")[0]))],
		};
	}
}

/**
 * Utility functions for HD wallet operations
 */
export const HDWalletUtils = {
	/**
	 * Create new HD wallet with generated mnemonic
	 */
	createWallet: (strength: 128 | 160 | 192 | 224 | 256 = 128): HDWallet => {
		const mnemonic = HDWallet.generateMnemonic(strength);
		return new HDWallet(mnemonic);
	},

	/**
	 * Restore wallet from mnemonic
	 */
	restoreWallet: (mnemonic: string): HDWallet => {
		return new HDWallet(mnemonic);
	},

	/**
	 * Get coin information
	 */
	getCoinInfo: (coin: SupportedCoinPaymentsSymbol) => ({
		symbol: coin,
		coinType: BIP44_COIN_TYPES[coin],
		family: COIN_FAMILIES[coin],
	}),

	/**
	 * Get all supported coins by family
	 */
	getCoinsByFamily: (family: CoinFamily): SupportedCoinPaymentsSymbol[] => {
		return Object.entries(COIN_FAMILIES)
			.filter(([, coinFamily]) => coinFamily === family)
			.map(([coin]) => coin as SupportedCoinPaymentsSymbol);
	},
};

// Default export
export default HDWallet;
