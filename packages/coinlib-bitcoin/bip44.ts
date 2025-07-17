import { SinglesigAddressType, BitcoinjsKeyPair } from "./types.js";
import { BitcoinjsNetwork, bip32MagicNumberToPrefix } from "./bitcoinish/index.js";
import { publicKeyToAddress } from "./helpers.js";
import { deriveHDNode, HDNode, validateHdKey, isValidXprv, isValidXpub } from "../coinlib-common/index.js";

export type { HDNode };
export { bip32MagicNumberToPrefix, deriveHDNode, isValidXprv, isValidXpub, validateHdKey };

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

export function deriveAddress(baseNode: HDNode, index: number, network: BitcoinjsNetwork, addressType: SinglesigAddressType): string {
	const keyPair = deriveKeyPair(baseNode, index, network);
	return publicKeyToAddress(keyPair.publicKey, network, addressType);
}

export function derivePrivateKey(baseNode: HDNode, index: number, network: BitcoinjsNetwork) {
	const keyPair = deriveKeyPair(baseNode, index, network);
	return keyPair.toWIF();
}

export function xprvToXpub(xprv: string, derivationPath: string, network: BitcoinjsNetwork) {
	const node = deriveHDNode(xprv, derivationPath, network);
	return node.neutered().toBase58();
}
