import type { CoinInfo } from "../../hd/types";
import { Keypair as StellarKeypair, StrKey, Networks, Contract } from "@stellar/stellar-sdk";
import { derivePath } from "ed25519-hd-key";

/**
 * Get derivation path for Stellar following BIP44 standard with Ed25519
 * Stellar uses: m/44'/148'/account'
 * Note: All components are hardened in Stellar's implementation
 */
export const getDerivationPathStellar = (coinInfo: CoinInfo, accountIndex: number): string => {
	// Validate slip44 is for Stellar (148)
	if (coinInfo.slip44 !== 148) {
		throw new Error(`Invalid slip44 for Stellar: expected 148, got ${coinInfo.slip44}`);
	}

	// Validate inputs
	if (accountIndex < 0) {
		throw new Error("Account indices must be non-negative");
	}

	// Stellar uses BIP44 with all hardened derivation
	return `m/44'/${coinInfo.slip44}'/${accountIndex}'`;
};

/**
 * Generate Stellar address using Ed25519 curve
 * Follows the standard Stellar key derivation process
 *
 * @param entropy - BIP39 entropy buffer or seed
 * @param derivationPath - Derivation path for the account
 * @returns Object containing address, keys, and extended keys
 */
export const generateStellarAddress = (
	derivationPath: string,
	entropy: Buffer
): {
	address: string | undefined;
	publicKey: string;
	privateKey: string;
	xpub: string;
	xprv: string;
} => {
	try {
		// Validate input parameters
		if (!entropy || entropy.length === 0) {
			throw new Error("Invalid entropy provided");
		}

		// Derive key using Ed25519 HD key derivation
		const { key } = derivePath(derivationPath, entropy.toString("hex"));

		const keypair = StellarKeypair.fromRawEd25519Seed(key);

		return {
			address: keypair.publicKey(),
			privateKey: keypair.secret(),
			publicKey: keypair.publicKey(),
			xpub: "unknown",
			xprv: "unknown",
		};
	} catch (error) {
		throw new Error(`Failed to generate Stellar address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Stellar address validation result
 */
export interface StellarAddressValidation {
	/** Whether the address is valid */
	isValid: boolean;
	/** Type of Stellar address */
	addressType?: "account" | "contract" | "seed";
}

/**
 * Enhanced Stellar address validation with comprehensive support
 *
 * @param address - The Stellar address to validate
 * @param network - Optional network to validate against (mainnet/testnet)
 * @returns Detailed validation result
 */
export const validateStellarAddress = (address: string): StellarAddressValidation => {
	// Input validation
	if (!address || typeof address !== "string") {
		throw new Error("Invalid address cannot be empty or non-string");
	}
	try {
		// 1. Check for Account ID (Public Key) - starts with 'G'
		if (address.startsWith("G")) {
			return validateAccountId(address);
		}

		// 3. Check for Contract Address - starts with 'C'
		if (address.startsWith("C")) {
			return validateContractAddress(address);
		}

		// 4. Check for Seed (Secret Key) - starts with 'S'
		if (address.startsWith("S")) {
			return validateSeed(address);
		}

		// If none of the above patterns match, it's invalid
		return { isValid: false };
	} catch (error) {
		throw new Error(`Failed to validate Stellar address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Validate Stellar Account ID (Public Key)
 *
 * @param address - The account ID to validate
 * @param network - Optional network validation
 * @returns Validation result
 */
const validateAccountId = (address: string): StellarAddressValidation => {
	try {
		// Use StrKey to validate the account ID format
		if (!StrKey.isValidEd25519PublicKey(address)) {
			throw new Error("Invalid Stellar account ID format");
		}

		// Decode to get raw bytes for additional validation
		const rawBytes = StrKey.decodeEd25519PublicKey(address);

		return {
			isValid: true,
			addressType: rawBytes.length ? "account" : undefined,
		};
	} catch (error) {
		throw new Error(`Failed to validate Stellar account ID: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Validate Stellar Contract Address
 *
 * @param address - The contract address to validate
 * @param network - Optional network validation
 * @returns Validation result
 */
const validateContractAddress = (address: string, network?: "mainnet" | "testnet"): StellarAddressValidation => {
	try {
		// Use StrKey to validate the contract address format
		if (!StrKey.isValidContract(address)) {
			return { isValid: false };
		}

		// Decode to get raw bytes
		const rawBytes = StrKey.decodeContract(address);

		return {
			isValid: true,
			addressType: rawBytes.length ? "contract" : undefined,
		};
	} catch (error) {
		throw new Error(`Failed to validate Stellar contract address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Validate Stellar Seed (Secret Key)
 *
 * @param address - The seed to validate
 * @param network - Optional network validation
 * @returns Validation result
 */
const validateSeed = (address: string): StellarAddressValidation => {
	try {
		// Use StrKey to validate the seed format
		if (!StrKey.isValidEd25519SecretSeed(address)) {
			throw new Error("Invalid Stellar seed format");
		}

		// Decode to get raw bytes
		const rawBytes = StrKey.decodeEd25519SecretSeed(address);

		return {
			isValid: true,
			addressType: rawBytes.length ? "seed" : undefined,
		};
	} catch (error) {
		throw new Error(`Failed to validate Stellar seed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
