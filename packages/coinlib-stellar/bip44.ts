import { StellarSignatory } from "./types.js";
import { deriveKeyPairForAnyPath, removeTrailingSlash } from "./helpers.js";
import StellarHDWallet from "stellar-hd-wallet";
import { bip39 } from "../coinlib-common/index.js";

export function deriveSignatory(seed: string, index: number): StellarSignatory {
	const wallet = seed.includes(" ") ? StellarHDWallet.fromMnemonic(seed) : StellarHDWallet.fromSeed(seed);
	const keypair = wallet.getKeypair(index);
	const secret = keypair.secret();
	const address = keypair.publicKey();
	return {
		address,
		secret,
	};
}

export function deriveSignatoryByPath(seed: string, derivationPath: string, index: number): StellarSignatory {
	const wallet = seed.includes(" ") ? StellarHDWallet.fromMnemonic(seed) : StellarHDWallet.fromSeed(seed);
	const fullPath = `${removeTrailingSlash(derivationPath)}/${index}'`;
	const keypair = deriveKeyPairForAnyPath(wallet, fullPath);
	const secret = keypair.secret();
	const address = keypair.publicKey();
	return {
		address,
		secret,
	};
}

export function generateMnemonic(): string {
	return StellarHDWallet.generateMnemonic();
}

export function mnemonicToSeed(mnemonic: string): string {
	return bip39.mnemonicToSeedSync(mnemonic).toString("hex");
}
