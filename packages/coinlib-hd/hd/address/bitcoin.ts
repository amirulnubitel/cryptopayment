import { getPubkeyToPayment, BIP32_PURPOSES, bip32 } from "../../../coinlib-utxo-lib";
import type { BIP32Interface, Network, PaymentType } from "../../../coinlib-utxo-lib";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";

// Additional imports for address validation
import { isCashAddress, toLegacyAddress, toCashAddress } from "../../../coinlib-utxo-lib/bchUtils";
import { fromBase58Check, fromBech32, getAddressType } from "../../../coinlib-utxo-lib/address";

/**
 * Get Bitcoin family network configuration
 *
 * @param coinInfo - The coin information containing network parameters
 * @returns Network configuration object compatible with coinlib-utxo-lib
 * @throws {Error} If required network parameters are missing
 */
export const getBitcoinNetwork = (coinInfo: CoinInfo): Network => {
	// Validate required coin info parameters
	if (!coinInfo.name) {
		throw new Error("Coin name is required for network configuration");
	}

	// Define network configurations based on coin info with proper defaults
	const baseNetwork: Network = {
		messagePrefix: `${coinInfo.name} Signed Message:\n`,
		bech32: coinInfo.bech32Prefix || (coinInfo.isTestnet ? "tb" : "bc"),
		bip32: {
			public: coinInfo.xpubMagic || (coinInfo.isTestnet ? 0x043587cf : 0x0488b21e),
			private: coinInfo.xprvMagic || (coinInfo.isTestnet ? 0x04358394 : 0x0488ade4),
		},
		pubKeyHash: coinInfo.addressPrefix ?? (coinInfo.isTestnet ? 0x6f : 0x00),
		scriptHash: coinInfo.scriptPrefix ?? (coinInfo.isTestnet ? 0xc4 : 0x05),
		wif: coinInfo.wifPrefix ?? (coinInfo.isTestnet ? 0xef : 0x80),
	};

	// Validate the network configuration before returning
	validateBitcoinNetwork(baseNetwork);

	return baseNetwork;
};

/**
 * Get BIP44 derivation path for Bitcoin family coins
 *
 * @param coinInfo - The coin information containing SLIP-44 coin type
 * @param accountIndex - Account index (0-based, will be hardened)
 * @param change - Change flag (0 for external/receiving, 1 for internal/change)
 * @param addressIndex - Address index within the account
 * @param paymentType - Payment type that determines the purpose field
 * @returns BIP44/49/84/86 derivation path string
 * @throws {Error} If paymentType is not supported or coinInfo is invalid
 */
export const getDerivationPathBitcoin = (coinInfo: CoinInfo, accountIndex: number, change: number, addressIndex: number, paymentType: PaymentType): string => {
	// Validate inputs
	if (!coinInfo || typeof coinInfo.slip44 !== "number") {
		throw new Error("Invalid coin info: SLIP-44 coin type is required");
	}

	if (accountIndex < 0 || !Number.isInteger(accountIndex)) {
		throw new Error("Account index must be a non-negative integer");
	}

	if (change !== 0 && change !== 1) {
		throw new Error("Change must be 0 (external/receiving) or 1 (internal/change)");
	}

	if (addressIndex < 0 || !Number.isInteger(addressIndex)) {
		throw new Error("Address index must be a non-negative integer");
	}

	// Get purpose from payment type - this will throw if payment type is unsupported
	const purpose = BIP32_PURPOSES[paymentType];
	if (!purpose) {
		throw new Error(`Unsupported payment type: ${paymentType}`);
	}

	return `m/${purpose}/${coinInfo.slip44}'/${accountIndex}'/${change}/${addressIndex}`;
};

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
 * Validate Bitcoin network configuration
 *
 * @param network - The network configuration to validate
 * @param options - Validation options
 * @returns True if network is valid
 * @throws {Error} If network configuration is invalid
 */
export const validateBitcoinNetwork = (network: Network, options: NetworkValidationOptions = {}): boolean => {
	const { validateBech32 = true, validateMagicBytes = true } = options;

	if (!network.messagePrefix) {
		throw new Error("Network must have a message prefix");
	}

	if (validateBech32 && network.bech32) {
		// Validate bech32 prefix format (should be 2-4 lowercase letters)
		if (!/^[a-z]{2,4}$/.test(network.bech32)) {
			throw new Error(`Invalid bech32 prefix format: ${network.bech32}`);
		}
	}

	if (validateMagicBytes) {
		// Validate BIP32 magic bytes are in reasonable ranges
		if (network.bip32.public < 0 || network.bip32.public > 0xffffffff) {
			throw new Error(`Invalid BIP32 public magic: ${network.bip32.public.toString(16)}`);
		}
		if (network.bip32.private < 0 || network.bip32.private > 0xffffffff) {
			throw new Error(`Invalid BIP32 private magic: ${network.bip32.private.toString(16)}`);
		}
	}

	return true;
};

/**
 * Generate Bitcoin family address and keys from a BIP32 node
 *
 * @param coinInfo - The coin information containing network parameters
 * @param node - BIP32 node containing the key material
 * @param paymentType - Type of address to generate (p2pkh, p2sh, p2wpkh, p2tr)
 * @returns Object containing address, keys, and extended keys
 * @throws {Error} If address generation fails or node is invalid
 */
export const generateBitcoinAddress = (coinInfo: CoinInfo, node: BIP32Interface, paymentType: PaymentType): BitcoinAddressInfo => {
	// Validate inputs
	if (!coinInfo) {
		throw new Error("Coin info is required");
	}

	if (!node) {
		throw new Error("BIP32 node is required");
	}

	if (!node.publicKey) {
		throw new Error("BIP32 node must have a public key");
	}

	try {
		// Get network configuration for this specific coin
		const network = getBitcoinNetwork(coinInfo);

		// Create a new BIP32 node with the correct network configuration
		// This ensures toWIF() uses the coin-specific network parameters
		let networkNode: BIP32Interface;
		if (node.privateKey) {
			// Import from private key with coin's network and preserve original node metadata
			networkNode = bip32.fromPrivateKey(node.privateKey, node.chainCode, network);
		} else {
			// Import from public key with coin's network and preserve original node metadata
			networkNode = bip32.fromPublicKey(node.publicKey, node.chainCode, network);
		}

		// Get payment function for the specified type
		const payment = getPubkeyToPayment(paymentType, network);

		// Generate payment object using the original node's public key
		const paymentObj = payment(node.publicKey);

		// Validate that we got an address (most payment types should generate one)
		if (!paymentObj.address) {
			throw new Error(`Failed to generate address for payment type: ${paymentType}`);
		}

		// Use the network-corrected node for WIF generation
		const privateKeyWIF = networkNode.privateKey ? networkNode.toWIF() : undefined;

		return {
			address: paymentObj.address,
			publicKey: node.publicKey.toString("hex"),
			privateKey: privateKeyWIF || "",
			xpub: networkNode.neutered().toBase58(),
			xprv: networkNode.privateKey ? networkNode.toBase58() : "",
		};
	} catch (error) {
		throw new Error(`Failed to generate Bitcoin address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Check if a payment type is supported for Bitcoin family
 *
 * @param paymentType - The payment type to check
 * @returns True if the payment type is supported
 */
export const isSupportedPaymentType = (paymentType: string): paymentType is PaymentType => {
	return paymentType in BIP32_PURPOSES;
};

/**
 * Get all supported payment types for Bitcoin family
 *
 * @returns Array of supported payment types
 */
export const getSupportedPaymentTypes = (): PaymentType[] => {
	return Object.keys(BIP32_PURPOSES) as PaymentType[];
};

/**
 * Get default payment type for a coin based on its capabilities
 *
 * @param coinInfo - The coin information
 * @returns Default payment type for the coin
 */
export const getDefaultPaymentType = (coinInfo: CoinInfo): PaymentType => {
	// Return the payment type specified in coin info, or use defaults based on capabilities
	if (coinInfo.paymentType && isSupportedPaymentType(coinInfo.paymentType)) {
		return coinInfo.paymentType as PaymentType;
	}

	// Default selection based on coin capabilities
	if (coinInfo.taproot) {
		return "p2tr";
	} else if (coinInfo.segwit) {
		return "p2wpkh";
	} else {
		return "p2pkh";
	}
};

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
 * Validate Bitcoin family address for all supported types and coins
 *
 * @param address - The address to validate
 * @param network - Optional network to validate against (mainnet/testnet)
 * @param coinSymbol - Optional specific coin symbol to validate against
 * @returns Validation result with address type, network, format, and coin info
 */
export const validateBitcoinAddress = (address: string, coinInfo: CoinInfo): BitcoinAddressValidation => {
	if (!address || typeof address !== "string") {
		throw new Error("Invalid address cannot be empty or non-string");
	}

	try {
		// 1. Check for Bitcoin Cash CashAddr format first
		if (address.includes(":") || /^[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{42,62}$/.test(address)) {
			return validateCashAddress(address, coinInfo);
		}

		// 2. Check for Bech32 addresses (P2WPKH, P2WSH, P2TR)
		if (/^[a-z]{2,5}1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]+$/i.test(address)) {
			return validateBech32Address(address, coinInfo);
		}

		// 3. Check for Base58 addresses (P2PKH, P2SH)
		if (/^[123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]+$/.test(address)) {
			return validateBase58Address(address, coinInfo);
		}

		return { isValid: false, addressType: undefined, format: undefined, network: undefined };
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Validate Bitcoin Cash CashAddr format addresses
 *
 * @param address - The address to validate
 * @param coinInfo - The coin information
 * @returns Validation result
 */
const validateCashAddress = (address: string, coinInfo: CoinInfo): BitcoinAddressValidation => {
	try {
		// Check if this coin supports Bitcoin Cash addressing
		if (coinInfo.shortcut !== "BCH" && !coinInfo.cashAddrPrefix) {
			throw new Error("Coin does not support Bitcoin Cash CashAddr format");
		}

		// Validate using isCashAddress from bchUtils
		if (!isCashAddress(address)) {
			throw new Error("Invalid Bitcoin Cash CashAddr address format");
		}

		// Try to convert to legacy to validate further
		const legacyAddress = toLegacyAddress(address);
		const cashaddrAddress = toCashAddress(address);

		// Determine address type by checking the legacy format
		const network = getBitcoinNetwork(coinInfo);
		const addressType = getAddressType(legacyAddress, network);

		if (addressType === "unknown") {
			throw new Error("Unknown address type");
		}

		// Map the address type to our format
		let mappedType: PaymentType;
		switch (addressType) {
			case "p2pkh":
			case "p2sh":
				mappedType = addressType;
				break;
			default:
				throw new Error(`Unsupported CashAddr address type: ${addressType}`);
		}

		return {
			isValid: true,
			addressType: mappedType,
			format: "cashaddr",
			network: coinInfo.isTestnet ? "testnet" : "mainnet",
			coinSpecific: {
				legacyAddress,
				cashaddrAddress,
			},
		};
	} catch (error) {
		throw new Error(`CashAddr validation failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Validate Bech32 format addresses (SegWit and Taproot)
 *
 * @param address - The address to validate
 * @param coinInfo - The coin information
 * @returns Validation result
 */
const validateBech32Address = (address: string, coinInfo: CoinInfo): BitcoinAddressValidation => {
	try {
		const network = getBitcoinNetwork(coinInfo);

		// Use the built-in address validation from coinlib-utxo-lib
		const addressType = getAddressType(address, network);

		if (addressType === "unknown") {
			throw new Error("Unknown address type");
		}

		// Parse the bech32 address to get details
		const { prefix } = fromBech32(address);

		// Validate prefix matches coin's bech32 prefix
		if (prefix !== network.bech32) {
			throw new Error(`Address prefix ${prefix} does not match expected ${network.bech32}`);
		}

		// Map the address type
		let mappedType: PaymentType;
		switch (addressType) {
			case "p2wpkh":
			case "p2tr":
				mappedType = addressType;
				break;
			default:
				throw new Error(`Unsupported Bech32 address type: ${addressType}`);
		}

		return {
			isValid: true,
			addressType: mappedType,
			format: "bech32",
			network: coinInfo.isTestnet ? "testnet" : "mainnet",
		};
	} catch (error) {
		throw new Error(`Bech32 address validation failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Validate Base58 format addresses (Legacy P2PKH and P2SH)
 *
 * @param address - The address to validate
 * @param coinInfo - The coin information
 * @returns Validation result
 */
const validateBase58Address = (address: string, coinInfo: CoinInfo): BitcoinAddressValidation => {
	try {
		const network = getBitcoinNetwork(coinInfo);

		// Use the built-in address validation from coinlib-utxo-lib
		const addressType = getAddressType(address, network);

		if (addressType === "unknown") {
			throw new Error("Unknown address type");
		}

		// Parse the base58 address to get version and hash
		const { version } = fromBase58Check(address, network);

		// Validate version byte matches expected values for this coin
		let expectedType: "p2pkh" | "p2sh";
		if (version === network.pubKeyHash) {
			expectedType = "p2pkh";
		} else if (version === network.scriptHash) {
			expectedType = "p2sh";
		} else {
			throw new Error("Invalid Base58 address format");
		}

		// Verify the address type matches what we expect
		if (addressType !== expectedType) {
			throw new Error("Address type does not match expected");
		}

		return {
			isValid: true,
			addressType: expectedType,
			format: "base58",
			network: coinInfo.isTestnet ? "testnet" : "mainnet",
		};
	} catch (error) {
		throw new Error(`Base58 address validation failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Get coin-specific validation settings
 *
 * @param coinInfo - The coin information
 * @returns Coin-specific validation settings
 */
export const getCoinValidationSettings = (coinInfo: CoinInfo) => {
	const settings = {
		supportsCashAddr: false,
		supportsSegwit: coinInfo.segwit || false,
		supportsTaproot: coinInfo.taproot || false,
		expectedBech32Prefix: coinInfo.bech32Prefix,
		cashAddrPrefix: coinInfo.cashAddrPrefix,
	};

	// Bitcoin Cash specific settings
	if (coinInfo.shortcut === "BCH") {
		settings.supportsCashAddr = true;
		settings.cashAddrPrefix = coinInfo.cashAddrPrefix || "bitcoincash";
	}

	// Set default bech32 prefixes if not specified
	if (coinInfo.segwit && !settings.expectedBech32Prefix) {
		switch (coinInfo.shortcut) {
			case "BTC":
				settings.expectedBech32Prefix = coinInfo.isTestnet ? "tb" : "bc";
				break;
			case "LTC":
				settings.expectedBech32Prefix = coinInfo.isTestnet ? "tltc" : "ltc";
				break;
			default:
				// Use coin name as prefix for other coins
				settings.expectedBech32Prefix = coinInfo.name.toLowerCase().slice(0, 3);
				break;
		}
	}

	return settings;
};
