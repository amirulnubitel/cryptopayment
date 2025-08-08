import type { CoinInfo } from "../../hd/types";
import { Keypair as StellarKeypair } from "@stellar/stellar-sdk";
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
