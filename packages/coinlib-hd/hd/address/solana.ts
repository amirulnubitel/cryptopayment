import type { CoinInfo } from "../../hd/types";
import { Keypair as SolanaKeypair, PublicKey } from "@solana/web3.js";
import { derivePath } from "ed25519-hd-key";

/**
 * Get derivation path for Solana following BIP44 standard with Ed25519
 * Solana uses: m/44'/501'/account'/address'
 * Note: All components are hardened in Solana's implementation
 */
export const getDerivationPathSolana = (coinInfo: CoinInfo, accountIndex: number, addressIndex: number): string => {
	// Validate slip44 is for Solana (501)
	if (coinInfo.slip44 !== 501) {
		throw new Error(`Invalid slip44 for Solana: expected 501, got ${coinInfo.slip44}`);
	}

	// Validate inputs
	if (accountIndex < 0 || addressIndex < 0) {
		throw new Error("Account and address indices must be non-negative");
	}

	// Solana uses BIP44 with all hardened derivation
	return `m/44'/${coinInfo.slip44}'/${accountIndex}'/${addressIndex}'`;
};

/**
 * Generate Solana address using Ed25519 curve
 * Follows the standard Solana key derivation process
 *
 * @param entropy - BIP39 entropy buffer or seed
 * @param derivationPath - Derivation path for the account
 * @returns Object containing address, keys, and extended keys
 */
export const generateSolanaAddress = (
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

		// Create Solana keypair from derived key
		const keypair = SolanaKeypair.fromSeed(key);

		// Get public key in Base58 format (Solana standard)
		const publicKeyBase58 = keypair.publicKey.toBase58();

		// Validate the generated public key
		try {
			new PublicKey(publicKeyBase58);
		} catch (error) {
			throw new Error("Generated public key is not valid for Solana");
		}

		return {
			address: publicKeyBase58,
			publicKey: publicKeyBase58,
			privateKey: Buffer.from(keypair.secretKey).toString("hex"),
			xpub: "", // Solana doesn't have traditional xpub, use public key
			xprv: "", // Use private key as xprv
		};
	} catch (error) {
		throw new Error(`Failed to generate Solana address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Solana address validation result
 */
export interface SolanaAddressValidation {
	/** Whether the address is valid */
	isValid: boolean;
	/** Type of address if valid */
	addressType?: string;
}

/**
 * Validate Solana address format
 * Solana addresses are Base58-encoded public keys (32 bytes)
 */
export const validateSolanaAddress = (address: string): SolanaAddressValidation => {
	try {
		if (!address || typeof address !== "string") {
			throw new Error("Invalid address cannot be empty or non-string");
		}
		const pubkey = new PublicKey(address);
		return { isValid: PublicKey.isOnCurve(pubkey.toBuffer()), addressType: "solana" };
	} catch (error) {
		throw new Error(`Failed to validate address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Get the bytes representation of a Solana address
 */
export const getSolanaAddressBytes = (address: string): Uint8Array => {
	try {
		const pubkey = new PublicKey(address);
		return pubkey.toBytes();
	} catch (error) {
		throw new Error(`Invalid Solana address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Create a Solana address from bytes
 */
export const createSolanaAddressFromBytes = (bytes: Uint8Array): string => {
	try {
		if (bytes.length !== 32) {
			throw new Error("Solana address must be exactly 32 bytes");
		}
		const pubkey = new PublicKey(bytes);
		return pubkey.toBase58();
	} catch (error) {
		throw new Error(`Failed to create Solana address from bytes: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Generate a keypair from a private key
 */
export const createKeypairFromPrivateKey = (privateKeyHex: string): SolanaKeypair => {
	try {
		const privateKeyBytes = Buffer.from(privateKeyHex, "hex");
		if (privateKeyBytes.length !== 64) {
			throw new Error("Solana private key must be exactly 64 bytes");
		}
		return SolanaKeypair.fromSecretKey(privateKeyBytes);
	} catch (error) {
		throw new Error(`Failed to create keypair from private key: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Get the public key from a private key
 */
export const getPublicKeyFromPrivateKey = (privateKeyHex: string): string => {
	try {
		const keypair = createKeypairFromPrivateKey(privateKeyHex);
		return keypair.publicKey.toBase58();
	} catch (error) {
		throw new Error(`Failed to derive public key: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
