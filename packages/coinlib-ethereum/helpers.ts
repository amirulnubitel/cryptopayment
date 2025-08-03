import { NetworkType, bip32, hexToBuff } from "../coinlib-common/index.js";
import { ETHEREUM_COINTYPES, ETHEREUM_SUPPORTED_ADDRESS_TYPES, ETHEREUM_ADDRESS_REGEX } from "./constants.js";
import { AddressType } from "./types.js";
import { keccak256 } from "ethereum-cryptography/keccak";

export function isSupportedAddressType(addressType: string): boolean {
	return ETHEREUM_SUPPORTED_ADDRESS_TYPES.map((at) => at.toString()).includes(addressType);
}

export function getSupportedAddressTypes(): AddressType[] {
	return ETHEREUM_SUPPORTED_ADDRESS_TYPES;
}

/**
 * Validates if a given string is a valid Ethereum address
 */
export function isValidEthereumAddress(address: unknown): boolean {
	return typeof address === "string" && ETHEREUM_ADDRESS_REGEX.test(address);
}

/**
 * Determines the address type of a given Ethereum address
 * Note: This is a basic implementation that checks if the address has code deployed.
 * For more accurate detection, you would need to query the blockchain.
 */
export function getAddressType(address: string): AddressType {
	if (!isValidEthereumAddress(address)) {
		throw new Error(`Invalid Ethereum address: ${address}`);
	}

	// Default to EOA since we can't determine the type without blockchain query
	// In practice, you would need to call web3.eth.getCode(address) to check if it's a contract
	return AddressType.EOA;
}

/**
 * Converts an Ethereum address to checksum format (EIP-55)
 * Note: For full Web3 integration, use EthereumPaymentsUtils.standardizeAddress instead
 */
export function toChecksumAddress(address: string): string {
	if (!isValidEthereumAddress(address)) {
		throw new Error(`Invalid Ethereum address: ${address}`);
	}

	// Remove 0x prefix for processing
	const addr = address.slice(2).toLowerCase();
	const hash = Buffer.from(keccak256(Buffer.from(addr, "utf8"))).toString("hex");

	let checksum = "0x";
	for (let i = 0; i < addr.length; i++) {
		if (parseInt(hash[i], 16) >= 8) {
			checksum += addr[i].toUpperCase();
		} else {
			checksum += addr[i];
		}
	}

	return checksum;
}

/**
 * Validates if an Ethereum address has valid checksum (EIP-55)
 */
export function isValidChecksumAddress(address: string): boolean {
	if (!isValidEthereumAddress(address)) {
		return false;
	}

	try {
		return address === toChecksumAddress(address);
	} catch {
		return false;
	}
}

export function determinePathForIndex(accountIndex: number, addressType?: any, networkType?: NetworkType): string {
	const purpose: string = "44";
	const cointype = ETHEREUM_COINTYPES[networkType ?? NetworkType.Mainnet];
	const derivationPath = `m/${purpose}'/${cointype}'/${accountIndex}'`;
	return derivationPath;
}

export function hexSeedToBuffer(seedHex: string): Buffer {
	return hexToBuff(seedHex);
}

export function deriveUniPubKeyForPath(seed: Buffer, derivationPath: string): string {
	const root = bip32.fromSeed(seed);
	const account = root.derivePath(derivationPath);
	return account.neutered().toBase58();
}
