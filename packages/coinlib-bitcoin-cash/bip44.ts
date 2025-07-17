import { BitcoinCashAddressFormat, BitcoinjsKeyPair } from "./types";
import { BitcoinjsNetwork } from "../coinlib-bitcoin";
import { publicKeyToAddress } from "./helpers";
import { HDNode, NetworkType, deriveHDNode, validateHdKey, isValidXprv, isValidXpub } from "../coinlib-common";
import { NETWORKS } from "./constants";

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
