import _ from "lodash";
import { isUndefined, isString } from "../ts-common/index.js";

import { SinglesigBitcoinPayments } from "./SinglesigBitcoinPayments.js";
import { KeyPairBitcoinPaymentsConfig, BitcoinjsKeyPair, SinglesigAddressType } from "./types.js";
import { privateKeyToKeyPair, publicKeyToAddress, publicKeyToKeyPair, publicKeyToString } from "./helpers.js";
import { PUBLIC_CONFIG_OMIT_FIELDS } from "./constants.js";

export class KeyPairBitcoinPayments extends SinglesigBitcoinPayments<KeyPairBitcoinPaymentsConfig> {
	readonly publicKeys: { [index: number]: string | undefined } = {};
	readonly privateKeys: { [index: number]: string | null | undefined } = {};
	readonly addresses: { [index: number]: string | undefined } = {};

	constructor(private config: KeyPairBitcoinPaymentsConfig) {
		super(config);

		Object.entries(config.keyPairs).forEach(([key, value]) => {
			if (typeof value === "undefined" || value === null) {
				return;
			}

			const i = Number.parseInt(key);
			let publicKey: string | Buffer;
			let privateKey: string | null = null;

			if (this.isValidPublicKey(value)) {
				publicKey = value;
			} else if (this.isValidPrivateKey(value)) {
				const keyPair = privateKeyToKeyPair(value, this.bitcoinjsNetwork);
				publicKey = keyPair.publicKey;
				// Ensure publicKey is a Buffer if it's a Uint8Array
				if (publicKey instanceof Uint8Array && !(publicKey instanceof Buffer)) {
					publicKey = Buffer.from(publicKey);
				}
				privateKey = value;
			} else {
				throw new Error(`KeyPairBitcoinPaymentsConfig.keyPairs[${i}] is not a valid ${this.networkType} private or public key`);
			}

			const address = publicKeyToAddress(publicKey, this.bitcoinjsNetwork, this.addressType);

			this.publicKeys[i] = publicKeyToString(publicKey);
			this.privateKeys[i] = privateKey;
			this.addresses[i] = address;
		});
	}

	getFullConfig(): KeyPairBitcoinPaymentsConfig {
		return {
			...this.config,
			network: this.networkType,
			addressType: this.addressType,
		};
	}

	getPublicConfig(): KeyPairBitcoinPaymentsConfig {
		return {
			..._.omit(this.getFullConfig(), PUBLIC_CONFIG_OMIT_FIELDS),
			keyPairs: this.publicKeys,
		};
	}

	getAccountId(index: number): string {
		const accountId = this.publicKeys[index] || "";
		if (!accountId) {
			throw new Error(`No KeyPairBitcoinPayments account configured at index ${index}`);
		}
		return accountId;
	}

	getAccountIds(index?: number): string[] {
		if (!isUndefined(index)) {
			return [this.getAccountId(index)];
		}
		return Object.values(this.publicKeys).filter(isString);
	}

	getKeyPair(index: number): BitcoinjsKeyPair {
		const privateKey = this.privateKeys[index];
		if (privateKey) {
			return privateKeyToKeyPair(privateKey, this.bitcoinjsNetwork);
		}
		const publicKey = this.publicKeys[index] || "";
		if (!this.isValidPublicKey(publicKey)) {
			throw new Error(`Cannot get publicKey ${index} - keyPair[${index}] is undefined or invalid`);
		}
		return publicKeyToKeyPair(publicKey, this.bitcoinjsNetwork);
	}

	getAddress(index: number, addressType?: SinglesigAddressType): string {
		if (addressType && addressType !== this.addressType) {
			const { publicKey } = this.getKeyPair(index);
			return publicKeyToAddress(publicKey, this.bitcoinjsNetwork, addressType);
		}
		const address = this.addresses[index] || "";
		if (!this.isValidAddress(address)) {
			throw new Error(`Cannot get address ${index} - keyPair[${index}] is undefined or invalid address`);
		}
		return address;
	}

	getPrivateKey(index: number): string {
		const privateKey = this.privateKeys[index] || "";
		if (!this.isValidPrivateKey(privateKey)) {
			throw new Error(`Cannot get private key ${index} - keyPair[${index}] is undefined`);
		}
		return privateKey;
	}
}

export default KeyPairBitcoinPayments;
