import { BitcoinjsKeyPair } from "./types.js";
import { BitcoinjsNetwork } from "../coinlib-bitcoin/index.js";
import { HDNode, deriveHDNode, isValidXpub, isValidXprv, validateHdKey } from "../coinlib-common/index.js";
import { publicKeyToAddress } from "./helpers.js";
import { SINGLESIG_ADDRESS_TYPE } from "./constants.js";

export type { HDNode };
export { deriveHDNode, isValidXprv, isValidXpub, validateHdKey };

export function deriveKeyPair(baseNode: HDNode, index: number, network: BitcoinjsNetwork): BitcoinjsKeyPair {
	const keyPair = baseNode.derive(0).derive(index);
	// Ensure publicKey is a Buffer
	if (keyPair.publicKey instanceof Uint8Array && !(keyPair.publicKey instanceof Buffer)) {
		(keyPair as any).publicKey = Buffer.from(keyPair.publicKey);
	}
	return keyPair as unknown as BitcoinjsKeyPair;
}

export function deriveAddress(baseNode: HDNode, index: number, network: BitcoinjsNetwork): string {
	const keyPair = deriveKeyPair(baseNode, index, network);
	return publicKeyToAddress(keyPair.publicKey, network, SINGLESIG_ADDRESS_TYPE);
}

export function derivePrivateKey(baseNode: HDNode, index: number, network: BitcoinjsNetwork) {
	const keyPair = deriveKeyPair(baseNode, index, network);
	return keyPair.toWIF();
}

export function xprvToXpub(xprv: string, derivationPath: string, network: BitcoinjsNetwork) {
	const node = deriveHDNode(xprv, derivationPath, network);
	return node.neutered().toBase58();
}
