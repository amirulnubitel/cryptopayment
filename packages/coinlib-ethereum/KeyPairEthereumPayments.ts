import { Payport } from "../coinlib-common/index.js";
import _ from "lodash";
import * as ethJsUtil from "@ethereumjs/util";

import { BaseEthereumPayments } from "./BaseEthereumPayments.js";
import { KeyPairEthereumPaymentsConfig } from "./types.js";
import { PUBLIC_CONFIG_OMIT_FIELDS } from "./constants.js";
import { buffToHex, hexToBuff } from "./utils.js";

export class KeyPairEthereumPayments extends BaseEthereumPayments<KeyPairEthereumPaymentsConfig> {
	readonly addresses: { [index: number]: string | undefined } = {};
	readonly privateKeys: { [index: number]: string | undefined } = {};
	readonly addressIndices: { [address: string]: number | undefined } = {};

	private keyPairs: KeyPairEthereumPaymentsConfig["keyPairs"];

	constructor(config: KeyPairEthereumPaymentsConfig) {
		super(config);

		this.keyPairs = config.keyPairs;
		Object.entries(config.keyPairs).forEach(([key, value]) => {
			if (typeof value === "undefined" || value === null) {
				return;
			}

			const i = Number.parseInt(key);
			let address: string;
			let pkey: string | undefined;

			if (this.isValidAddress(value)) {
				address = this.standardizeAddressOrThrow(value);
			} else if (this.isValidPublicKey(value)) {
				address = this.publicKeyToAddress(value);
			} else if (this.isValidPrivateKey(value)) {
				address = this.privateKeyToAddress(value);
				pkey = value;
			} else {
				return;
				// throw new Error(`KeyPairEthereumPaymentsConfig.keyPairs[${i}] is not a valid private key, public key, or address`)
			}

			this.addresses[i] = address;
			if (pkey) {
				this.privateKeys[i] = pkey;
			}

			const existingIndex = this.addressIndices[address];
			if (typeof existingIndex === "number") {
				// this.logger.debug(`KeyPairEthereumPaymentsConfig.keyPairs[${i}] is a duplicate address of index ${existingIndex}`)
			}
			this.addressIndices[address] = i;
		});
	}

	getPublicConfig(): KeyPairEthereumPaymentsConfig {
		return {
			..._.omit(this.getFullConfig(), PUBLIC_CONFIG_OMIT_FIELDS),
			keyPairs: this.addresses,
		};
	}

	getAccountId(index: number): string {
		const accountId = this.addresses[index];
		if (!accountId) {
			return "";
			// throw new Error(`Cannot get account ID at ${index} - keyPair[${index}] is ${this.keyPairs[index]}`)
		}
		return accountId;
	}

	getAccountIds(): string[] {
		return Object.keys(this.addressIndices);
	}

	async getPayport(index: number): Promise<Payport> {
		let address = this.addresses[index];
		if (!address) {
			address = "";
			// throw new Error(`Cannot get payport at ${index} - keyPair[${index}] is ${this.keyPairs[index]}`)
		}
		return { address };
	}

	async getPrivateKey(index: number): Promise<string> {
		let privateKey = this.privateKeys[index];
		if (!privateKey) {
			privateKey = "";
			// throw new Error(`Cannot get private key at ${index}`)
		}
		return privateKey;
	}

	/**
	 * Gets a key pair (public key and private key) for the given index
	 * @param index The index of the key pair to retrieve
	 * @returns An object containing publicKey and privateKey (if available)
	 */
	getKeyPair(index: number): { publicKey: string; privateKey?: string } {
		const address = this.addresses[index];
		if (!address) {
			throw new Error(`Cannot get key pair at index ${index} - no key configured`);
		}

		const privateKey = this.privateKeys[index];

		// If we have a private key, derive the public key from it
		if (privateKey) {
			// Get public key from private key using ethereumjs util
			const privKeyBuffer = hexToBuff(privateKey);
			// privateToPublic is available in @ethereumjs/util
			const pubKeyBuffer = Buffer.from(ethJsUtil.privateToPublic(privKeyBuffer));
			const publicKey = buffToHex(pubKeyBuffer);

			return {
				publicKey,
				privateKey,
			};
		}

		// If we only have an address or public key stored, try to find the public key
		// Note: For addresses, we cannot derive the public key without the private key
		const keyPairValue = this.keyPairs[index];
		if (typeof keyPairValue === "string" && this.isValidPublicKey(keyPairValue)) {
			return {
				publicKey: keyPairValue,
			};
		}

		throw new Error(`Cannot get key pair at index ${index} - insufficient key material (need private key or public key)`);
	}

	/**
	 * Gets the public key for the given index
	 * @param index The index of the public key to retrieve
	 * @returns The public key as a hex string
	 */
	getPublicKey(index: number): string {
		const keyPair = this.getKeyPair(index);
		return keyPair.publicKey;
	}
}

export default KeyPairEthereumPayments;
