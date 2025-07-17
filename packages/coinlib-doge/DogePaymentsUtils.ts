import { bitcoinish, AddressType, AddressTypeT } from "../coinlib-bitcoin/index.js";
import { NetworkType } from "../coinlib-common/index.js";
import { toBitcoinishConfig } from "./utils.js";
import { DogePaymentsUtilsConfig } from "./types.js";
import { isValidAddress, isValidPrivateKey, isValidPublicKey, standardizeAddress, isSupportedAddressType, getSupportedAddressTypes } from "./helpers.js";
import { DEFAULT_FEE_LEVEL_BLOCK_TARGETS, DEFAULT_ADDRESS_TYPE, NETWORKS, DOGE_NETWORK_CONSTANTS } from "./constants.js";
import { assertType } from "../ts-common/index.js";

export class DogePaymentsUtils extends bitcoinish.BitcoinishPaymentsUtils {
	constructor(config: DogePaymentsUtilsConfig = {}) {
		super(toBitcoinishConfig(config));
		this.feeLevelBlockTargets = config.feeLevelBlockTargets ?? DEFAULT_FEE_LEVEL_BLOCK_TARGETS;
	}

	isValidAddress(address: string) {
		return isValidAddress(address, this.networkType);
	}

	standardizeAddress(address: string) {
		return standardizeAddress(address, this.networkType);
	}

	isValidPublicKey(publicKey: string) {
		return isValidPublicKey(publicKey, this.networkType);
	}

	isValidPrivateKey(privateKey: string) {
		return isValidPrivateKey(privateKey, this.networkType);
	}

	isSupportedAddressType(addressType: string): boolean {
		return isSupportedAddressType(addressType);
	}

	getSupportedAddressTypes(): AddressType[] {
		return getSupportedAddressTypes();
	}

	determinePathForIndex(accountIndex: number, options?: { addressType?: string }): string {
		const addressType = options?.addressType ? assertType(AddressTypeT, options?.addressType) : DEFAULT_ADDRESS_TYPE;
		const networkType: NetworkType = this.networkType;
		if (!this.determinePathForIndexFn) {
			const functions = {
				isSupportedAddressType,
			};
			this.determinePathForIndexFn = bitcoinish.createDeterminePathForIndexHelper(DOGE_NETWORK_CONSTANTS, functions);
		}
		const derivationPath: string = this.determinePathForIndexFn(accountIndex, addressType, networkType);
		return derivationPath;
	}

	deriveUniPubKeyForPath(seed: Buffer, derivationPath: string): string {
		if (!this.deriveUniPubKeyForPathFn) {
			const constants = {
				networks: NETWORKS,
				networkType: this.networkType,
			};
			this.deriveUniPubKeyForPathFn = bitcoinish.createDeriveUniPubKeyForPathHelper(constants);
		}
		const uniPubKey = this.deriveUniPubKeyForPathFn(seed, derivationPath);
		return uniPubKey;
	}
}
