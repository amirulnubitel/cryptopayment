import { BitcoinCashAddressFormat, BitcoinjsKeyPair } from "./types.js";
import { BitcoinjsNetwork } from "../coinlib-bitcoin/index.js";
import { publicKeyToAddress } from "./helpers.js";
import { HDNode, NetworkType, deriveHDNode, validateHdKey, isValidXprv, isValidXpub } from "../coinlib-common/index.js";
import { NETWORKS } from "./constants.js";

export type { HDNode };
export { deriveHDNode, validateHdKey, isValidXprv, isValidXpub };

export function deriveKeyPair(baseNode: HDNode, index: number, network: BitcoinjsNetwork): BitcoinjsKeyPair {
	return baseNode.derive(0).derive(index) as unknown as BitcoinjsKeyPair;
}

export function deriveAddress(baseNode: HDNode, index: number, networkType: NetworkType, format: BitcoinCashAddressFormat): string {
	const keyPair = deriveKeyPair(baseNode, index, NETWORKS[networkType]);
	return publicKeyToAddress(keyPair.publicKey, networkType, format);
}

export function derivePrivateKey(baseNode: HDNode, index: number, networkType: NetworkType) {
	const keyPair = deriveKeyPair(baseNode, index, NETWORKS[networkType]);
	return keyPair.toWIF();
}

export function xprvToXpub(xprv: string, derivationPath: string, network: BitcoinjsNetwork) {
	const node = deriveHDNode(xprv, derivationPath, network);
	return node.neutered().toBase58();
}
