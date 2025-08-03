import { TronWeb } from "tronweb";
import { DECIMAL_PLACES, TRON_COINTYPES, TRON_SUPPORTED_ADDRESS_TYPES } from "./constants.js";
import { createUnitConverters, NetworkType, bip32 } from "../coinlib-common/index.js";
import pkg from "elliptic";
const { ec: EC } = pkg;

const ec = new EC("secp256k1");

const { toMainDenominationBigNumber, toMainDenominationString, toMainDenominationNumber, toBaseDenominationBigNumber, toBaseDenominationString, toBaseDenominationNumber } = createUnitConverters(DECIMAL_PLACES);

export { toMainDenominationBigNumber, toMainDenominationString, toMainDenominationNumber, toBaseDenominationBigNumber, toBaseDenominationString, toBaseDenominationNumber };

export function isValidXprv(xprv: string): boolean {
	return xprv.startsWith("xprv");
}

export function isValidXpub(xpub: string): boolean {
	return xpub.startsWith("xpub");
}

export function isValidAddress(address: string): boolean {
	return TronWeb.isAddress(address);
}

export function isValidExtraId(extraId: string): boolean {
	return false;
}

export function isValidPrivateKey(privateKey: string): boolean {
	try {
		privateKeyToAddress(privateKey);
		return true;
	} catch {
		return false;
	}
}

export function privateKeyToAddress(privateKey: string): string {
	const address = TronWeb.address.fromPrivateKey(privateKey);
	if (isValidAddress(address)) {
		return address;
	} else {
		throw new Error("Validation failed for address derived from private key");
	}
}

export function privateKeyToPublicKey(privateKey: string): string {
	// Remove 0x prefix if present
	const cleanPrivateKey = privateKey.startsWith("0x") ? privateKey.slice(2) : privateKey;

	// Create key from private key and get public key
	const key = ec.keyFromPrivate(cleanPrivateKey, "hex");
	const pubKey = key.getPublic();

	// Get X and Y coordinates of the public key
	const x = pubKey.getX();
	const y = pubKey.getY();

	let xHex = x.toString("hex");
	while (xHex.length < 64) {
		xHex = `0${xHex}`;
	}

	let yHex = y.toString("hex");
	while (yHex.length < 64) {
		yHex = `0${yHex}`;
	}

	// Return uncompressed public key with 04 prefix
	const pubKeyHex = `04${xHex}${yHex}`;
	return pubKeyHex;
}

export function isSupportedAddressType(addressType: string): boolean {
	return TRON_SUPPORTED_ADDRESS_TYPES.map((at) => at.toString()).includes(addressType);
}

export function getSupportedAddressTypes(): string[] {
	return TRON_SUPPORTED_ADDRESS_TYPES;
}

export function determinePathForIndex(accountIndex: number, addressType?: any, networkType?: NetworkType): string {
	const purpose: string = "44";
	const cointype = TRON_COINTYPES[networkType ?? NetworkType.Mainnet];
	const derivationPath = `m/${purpose}'/${cointype}'/${accountIndex}'`;
	return derivationPath;
}

export function hexSeedToBuffer(seedHex: string): Buffer {
	const seedBuffer = Buffer.from(seedHex, "hex");
	return seedBuffer;
}

export function deriveUniPubKeyForPath(seed: Buffer, derivationPath: string): string {
	const root = bip32.fromSeed(seed);
	const account = root.derivePath(derivationPath);
	return account.neutered().toBase58();
}
