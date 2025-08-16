import type { BIP32Interface } from "../../../coinlib-utxo-lib";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";
import { getAddress, computeAddress, SigningKey, isAddress } from "ethers";

/**
 * Get derivation path for Ethereum family coins following BIP44 standard
 * BIP44: m/44'/coin_type'/account'/change/address_index
 * Note: Ethereum typically uses change=0 (external addresses)
 */
export const getDerivationPathEthereum = (coinInfo: CoinInfo, accountIndex: number, change: number, addressIndex: number): string => {
	// Validate inputs
	if (accountIndex < 0 || change < 0 || addressIndex < 0) {
		throw new Error("Account, change, and address indices must be non-negative");
	}

	return `m/44'/${coinInfo.slip44}'/${accountIndex}'/${change}/${addressIndex}`;
};

/**
 * Generate Ethereum family address using ethers utilities
 * Properly handles public key decompression and Keccak256 hashing
 */
export const generateEthereumAddress = (
	node: BIP32Interface
): {
	address: string | undefined;
	publicKey: string;
	privateKey: string;
	xpub: string;
	xprv: string;
} => {
	try {
		// Validate inputs
		if (!node) {
			throw new Error("BIP32 node is required");
		}
		if (!node.publicKey) {
			throw new Error("Public key not available in BIP32 node");
		}

		// For Ethereum, we need the uncompressed public key
		// The node.publicKey is compressed (33 bytes), we need to expand it to uncompressed (65 bytes)
		const compressedPublicKey = node.publicKey;

		// Create a SigningKey from the private key to get the uncompressed public key
		let uncompressedPublicKey: string;
		let privateKeyHex: string;

		if (node.privateKey) {
			// If we have private key, use it to derive the correct uncompressed public key
			privateKeyHex = `0x${node.privateKey.toString("hex")}`;
			const signingKey = new SigningKey(privateKeyHex);
			uncompressedPublicKey = signingKey.publicKey; // This gives us the full uncompressed key with 0x04 prefix
		} else {
			// If no private key available, try to compute address from compressed public key
			// This is less reliable but may work for view-only scenarios
			uncompressedPublicKey = `0x${compressedPublicKey.toString("hex")}`;
			privateKeyHex = "";
		}

		// Compute Ethereum address from uncompressed public key
		const address = computeAddress(uncompressedPublicKey);

		// Validate the generated address
		if (!isAddress(address)) {
			throw new Error("Generated address is not a valid Ethereum address");
		}

		// Ensure address is checksummed
		const checksummedAddress = getAddress(address);

		return {
			address: checksummedAddress,
			publicKey: uncompressedPublicKey,
			privateKey: privateKeyHex,
			xpub: node.neutered().toBase58(),
			xprv: node.toBase58(),
		};
	} catch (error) {
		throw new Error(`Failed to generate Ethereum address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Ethereum address validation result
 */
export interface EthereumAddressValidation {
	/** Whether the address is valid */
	isValid: boolean;
	/** Type of address if valid */
	addressType?: string;
}

/**
 * Validate Ethereum address format and optionally check network compatibility
 */
export const validateEthereumAddress = (address: string, coinInfo: CoinInfo): EthereumAddressValidation => {
	try {
		if (!address || typeof address !== "string") {
			throw new Error("Invalid address cannot be empty or non-string");
		}

		getChecksummedAddress(address);

		return {
			isValid: true,
			addressType: coinInfo.type || "ETH", // Could be expanded to differentiate between mainnet/testnet if needed
		};
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Get checksummed version of an Ethereum address
 */
export const getChecksummedAddress = (address: string): string => {
	try {
		if (!isAddress(address)) {
			throw new Error("Invalid Ethereum address format");
		}
		return getAddress(address);
	} catch (error) {
		throw new Error(`Failed to checksum address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
