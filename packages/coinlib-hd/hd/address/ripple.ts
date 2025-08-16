import type { BIP32Interface } from "../../../coinlib-utxo-lib";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";
import * as xrpl from "xrpl";

/**
 * Get derivation path for coin
 */
export const getDerivationPathRipple = (coinInfo: CoinInfo, accountIndex: number, change: number, addressIndex: number): string => {
	return `m/44'/${coinInfo.slip44}'/${accountIndex}'/${change}/${addressIndex}`;
};

/**
 * Generate Ripple family address
 */
export const generateRippleAddress = (node: BIP32Interface, mnemonic: string, derivationPath: string): { address: string | undefined; publicKey: string; privateKey: string; xpub: string; xprv: string } => {
	// Get raw secp256k1 public & private keys
	const privateKeyHex = node.privateKey?.toString("hex");
	const publicKeyHex = node.publicKey.toString("hex");

	if (!privateKeyHex) {
		throw new Error("BIP32 node must have a private key");
	}

	// Ripple classic address from public key
	const address = xrpl.deriveAddress(publicKeyHex);

	// Create XRPL Wallet from raw private key
	const wallet = xrpl.Wallet.fromMnemonic(mnemonic, {
		derivationPath: derivationPath,
		mnemonicEncoding: "bip39",
	});

	return {
		address,
		publicKey: publicKeyHex,
		privateKey: wallet.seed || "",
		xpub: node.neutered().toBase58(),
		xprv: node.toBase58(),
	};
};

export const validateRippleAddress = (address: string): { isValid: boolean; addressType?: string } => {
	try {
		if (!address || typeof address !== "string") {
			throw new Error("Invalid address cannot be empty or non-string");
		}

		if (xrpl.isValidClassicAddress(address)) {
			return { isValid: true, addressType: "classic" };
		}

		if (xrpl.isValidXAddress(address)) {
			// const decoded = xrpl.xAddressToClassicAddress(address);
			return { isValid: true, addressType: "x-address" };
		}

		throw new Error("Invalid Ripple address format");
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
