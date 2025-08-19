import type { BIP32Interface } from "../../../coinlib-utxo-lib";
import type { CoinInfo, AddressValidation } from "../../../coinlib-hd/hd/types";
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
export const generateRippleAddress = (node: BIP32Interface, mnemonic: string, derivationPath: string): { address: string | undefined; publicKey: string; privateKey: string; xpub: string; xprv: string; destinationTag?: string } => {
	// Create XRPL Wallet from raw private key
	const wallet = xrpl.Wallet.fromMnemonic(mnemonic, {
		derivationPath: derivationPath,
		mnemonicEncoding: "bip39",
	});

	const dest = Number(derivationPath.split("/").pop());

	return {
		address: wallet.classicAddress,
		publicKey: wallet.publicKey,
		privateKey: wallet.seed || wallet.privateKey,
		xpub: node.neutered().toBase58(),
		xprv: node.toBase58(),
		...(dest >= 2 && { destinationTag: dest.toString() }),
	};
};

export const validateRippleAddress = (address: string): AddressValidation => {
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
