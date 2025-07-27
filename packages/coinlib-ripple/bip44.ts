import { bip32, HDNode } from "../coinlib-common/index.js";
import baseX from "base-x";
import { padLeft } from "./utils.js";
import crypto from "crypto";
import { RippleSignatory } from "./types.js";
import rippleKeypairs from "ripple-keypairs";

export const RIPPLE_B58_DICT = "rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz";
export const base58 = baseX(RIPPLE_B58_DICT);

export const derivationPath = "m/44'/144'/0'";
const derivationPathParts = derivationPath.split("/").slice(1);

export function deriveSignatory(hdKey: string, index: number): RippleSignatory {
	const key = bip32.fromBase58(hdKey);
	const derived = deriveBasePath(key).derive(0).derive(index);
	const privateKey = derived.isNeutered() ? "" : hdNodeToPrivateKey(derived);
	const publicKey = hdNodeToPublicKey(derived);
	const address = publicKeyToAddress(publicKey);

	// Always use the keypair format for better compatibility with wallet generators
	let secret: string | { privateKey: string; publicKey: string };

	if (privateKey && !derived.isNeutered()) {
		// Use keypair format that includes both private and public keys
		secret = {
			privateKey,
			publicKey,
		};
	} else {
		// For read-only wallets, still provide public key information
		secret = {
			privateKey: "",
			publicKey,
		};
	}

	return {
		address,
		secret,
	};
}

/**
 * Generate a ripple-compatible seed from HD key derivation
 * This is a separate function for when a seed format is specifically needed
 */
export function deriveSignatorySeed(hdKey: string, index: number): RippleSignatory {
	const key = bip32.fromBase58(hdKey);
	const derived = deriveBasePath(key).derive(0).derive(index);
	const privateKey = derived.isNeutered() ? "" : hdNodeToPrivateKey(derived);
	const publicKey = hdNodeToPublicKey(derived);
	const address = publicKeyToAddress(publicKey);

	// Create a proper seed from the private key for ripple-lib compatibility
	let secret: string | { privateKey: string; publicKey: string };

	if (privateKey && !derived.isNeutered()) {
		// Generate a seed from the derived key's private key using ripple-keypairs
		try {
			// Use the private key as entropy to generate a seed that ripple-lib can use
			const privateKeyBuffer = Buffer.from(privateKey, "hex");

			// Use the first 16 bytes as entropy for seed generation
			const entropy = privateKeyBuffer.slice(0, 16);

			const seed = rippleKeypairs.generateSeed({ entropy });
			secret = seed;
		} catch {
			// Fallback to the keypair format if seed generation fails
			secret = {
				privateKey,
				publicKey,
			};
		}
	} else {
		// Read-only case
		secret = "";
	}

	return {
		address,
		secret,
	};
}

export function xprvToXpub(xprv: string | HDNode): string {
	const key = typeof xprv === "string" ? bip32.fromBase58(xprv) : xprv;
	const derivedPubKey = deriveBasePath(key);
	return derivedPubKey.neutered().toBase58();
}

export function generateNewKeys(): { xpub: string; xprv: string } {
	const key = bip32.fromSeed(crypto.randomBytes(32));
	const xprv = key.toBase58();
	const xpub = xprvToXpub(xprv);
	return {
		xprv,
		xpub,
	};
}

// HELPER FUNCTIONS

function deriveBasePath(key: HDNode): HDNode {
	const parts = derivationPathParts.slice(key.depth);
	if (parts.length > 0) {
		return key.derivePath(`m/${parts.join("/")}`);
	}
	return key;
}

export function hdNodeToPublicKey(key: HDNode): string {
	const hexKey = padLeft(Buffer.from(key.publicKey).toString("hex"), 66, "0");
	return hexKey.toUpperCase();
}

export function hdNodeToPrivateKey(key: HDNode): string {
	if (key.isNeutered() || typeof key.privateKey === "undefined") {
		throw new Error("Cannot derive private key from neutered bip32 node");
	}
	const hexKey = padLeft(Buffer.from(key.privateKey).toString("hex"), 64, "0");
	return hexKey.toUpperCase();
}

/**
 * Source: https://xrpl.org/accounts.html#address-encoding
 */
export function publicKeyToAddress(pubkeyHex: string): string {
	const pubkeyBuffer = Buffer.from(pubkeyHex, "hex");
	const pubkeyInnerHash = crypto.createHash("sha256").update(pubkeyBuffer);
	const pubkeyOuterHash = crypto.createHash("ripemd160");
	pubkeyOuterHash.update(pubkeyInnerHash.digest());
	const accountId = pubkeyOuterHash.digest();
	const addressTypePrefix = Buffer.from([0x00]);
	const payload = Buffer.concat([addressTypePrefix, accountId]);
	const chksumHash1 = crypto.createHash("sha256").update(payload).digest();
	const chksumHash2 = crypto.createHash("sha256").update(chksumHash1).digest();
	const checksum = chksumHash2.slice(0, 4);
	const dataToEncode = Buffer.concat([payload, checksum]);
	const address = base58.encode(dataToEncode);
	return address;
}
