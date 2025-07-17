import { SinglesigAddressType, LitecoinjsKeyPair, LitecoinAddressFormat } from "./types.js";
import { publicKeyToAddress } from "./helpers.js";
import { NetworkType, HDNode, deriveHDNode as commonDerive, isValidXprv, isValidXpub, validateHdKey, convertXPrefixHdKeys } from "../coinlib-common/index.js";
import { NETWORKS } from "./constants.js";

export type { HDNode };
export { isValidXprv, isValidXpub, validateHdKey, convertXPrefixHdKeys };

/**
 * Derive the base HDNode required for deriveKeyPair, deriveAddress, and derivePrivateKey functions
 *
 * This partially applies the derivation path starting at the already derived depth of the provided key.
 */
export function deriveHDNode(hdKey: string, derivationPath: string, networkType: NetworkType): HDNode {
	const network = NETWORKS[networkType];
	return commonDerive(hdKey, derivationPath, network);
}

export function deriveKeyPair(baseNode: HDNode, index: number): LitecoinjsKeyPair {
	return baseNode.derive(0).derive(index) as unknown as LitecoinjsKeyPair;
}

export function deriveAddress(baseNode: HDNode, index: number, networkType: NetworkType, addressType: SinglesigAddressType, format: LitecoinAddressFormat): string {
	const keyPair = deriveKeyPair(baseNode, index);
	return publicKeyToAddress(keyPair.publicKey, networkType, addressType, format);
}

export function derivePrivateKey(baseNode: HDNode, index: number) {
	const keyPair = deriveKeyPair(baseNode, index);
	return keyPair.toWIF();
}

export function xprvToXpub(xprv: string, derivationPath: string, networkType: NetworkType) {
	const node = deriveHDNode(xprv, derivationPath, networkType);
	return node.neutered().toBase58();
}
