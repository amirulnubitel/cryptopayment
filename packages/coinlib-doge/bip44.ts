import { BitcoinjsKeyPair } from "./types.js";
import { BitcoinjsNetwork } from "../coinlib-bitcoin/index.js";
import { HDNode, deriveHDNode, isValidXpub, isValidXprv, validateHdKey } from "../coinlib-common/index.js";
import { publicKeyToAddress } from "./helpers.js";
import { SINGLESIG_ADDRESS_TYPE } from "./constants.js";

export type { HDNode };
export { deriveHDNode, isValidXprv, isValidXpub, validateHdKey };

export function deriveKeyPair(baseNode: HDNode, index: number, network: BitcoinjsNetwork): BitcoinjsKeyPair {
	const keyPair = baseNode.derive(0).derive(index);
	// Create a wrapper that ensures publicKey is always a Buffer
	const wrappedKeyPair = {
		...keyPair,
		get publicKey() {
			const pubKey = keyPair.publicKey;
			return pubKey instanceof Uint8Array && !(pubKey instanceof Buffer) ? Buffer.from(pubKey) : pubKey;
		},
		get privateKey() {
			return keyPair.privateKey;
		},
		toWIF: keyPair.toWIF?.bind(keyPair),
		sign: keyPair.sign?.bind(keyPair),
	};
	return wrappedKeyPair as unknown as BitcoinjsKeyPair;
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
