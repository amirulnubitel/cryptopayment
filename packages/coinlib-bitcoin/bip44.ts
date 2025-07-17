import { SinglesigAddressType, BitcoinjsKeyPair } from "./types.js";
import { BitcoinjsNetwork, bip32MagicNumberToPrefix } from "./bitcoinish/index.js";
import { publicKeyToAddress } from "./helpers.js";
import { deriveHDNode, HDNode, validateHdKey, isValidXprv, isValidXpub } from "../coinlib-common/index.js";

export type { HDNode };
export { bip32MagicNumberToPrefix, deriveHDNode, isValidXprv, isValidXpub, validateHdKey };

export function deriveKeyPair(baseNode: HDNode, index: number, network: BitcoinjsNetwork): BitcoinjsKeyPair {
	return baseNode.derive(0).derive(index) as unknown as BitcoinjsKeyPair;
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
