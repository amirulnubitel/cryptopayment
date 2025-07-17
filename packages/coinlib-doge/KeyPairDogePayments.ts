import _ from "lodash";
import { isUndefined, isString } from "../ts-common/index.js";
import { PUBLIC_CONFIG_OMIT_FIELDS } from "../coinlib-bitcoin/index.js";

import { SinglesigDogePayments } from "./SinglesigDogePayments.js";
import { KeyPairDogePaymentsConfig, BitcoinjsKeyPair } from "./types.js";
import { privateKeyToKeyPair, publicKeyToAddress, publicKeyToKeyPair, publicKeyToString } from "./helpers.js";
import { SINGLESIG_ADDRESS_TYPE } from "./constants.js";

export class KeyPairDogePayments extends SinglesigDogePayments<KeyPairDogePaymentsConfig> {
	readonly publicKeys: { [index: number]: string | undefined } = {};
	readonly privateKeys: { [index: number]: string | null | undefined } = {};
	readonly addresses: { [index: number]: string | undefined } = {};

	constructor(private config: KeyPairDogePaymentsConfig) {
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
				publicKey = privateKeyToKeyPair(value, this.bitcoinjsNetwork).publicKey;
				privateKey = value;
			} else {
				throw new Error(`KeyPairDogePaymentsConfig.keyPairs[${i}] is not a valid ${this.networkType} private or public key`);
			}

			const address = publicKeyToAddress(publicKey, this.bitcoinjsNetwork, SINGLESIG_ADDRESS_TYPE);

			this.publicKeys[i] = publicKeyToString(publicKey);
			this.privateKeys[i] = privateKey;
			this.addresses[i] = address;
		});
	}

	getFullConfig(): KeyPairDogePaymentsConfig {
		return {
			...this.config,
			network: this.networkType,
		};
	}

	getPublicConfig(): KeyPairDogePaymentsConfig {
		return {
			..._.omit(this.getFullConfig(), PUBLIC_CONFIG_OMIT_FIELDS),
			keyPairs: this.publicKeys,
		};
	}

	getAccountId(index: number): string {
		const accountId = this.publicKeys[index] || "";
		if (!accountId) {
			throw new Error(`No KeyPairDogePayments account configured at index ${index}`);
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
			const keyPair = privateKeyToKeyPair(privateKey, this.bitcoinjsNetwork);
			// Create a wrapper that ensures properties are proper Buffer types
			const wrappedKeyPair = {
				...keyPair,
				get publicKey() {
					const pubKey = keyPair.publicKey;
					return pubKey instanceof Uint8Array && !(pubKey instanceof Buffer) ? Buffer.from(pubKey) : pubKey;
				},
				get privateKey() {
					const privKey = keyPair.privateKey;
					if (privKey && !(privKey instanceof Buffer)) {
						return Buffer.from(privKey instanceof Uint8Array ? privKey : Buffer.from(privKey));
					}
					return privKey;
				},
				toWIF: keyPair.toWIF?.bind(keyPair),
				sign: keyPair.sign?.bind(keyPair),
			};
			return wrappedKeyPair as BitcoinjsKeyPair;
		}
		const publicKey = this.publicKeys[index] || "";
		if (!this.isValidPublicKey(publicKey)) {
			throw new Error(`Cannot get publicKey ${index} - keyPair[${index}] is undefined or invalid`);
		}
		const keyPair = publicKeyToKeyPair(publicKey, this.bitcoinjsNetwork);
		// Create a wrapper that ensures properties are proper Buffer types
		const wrappedKeyPair = {
			...keyPair,
			get publicKey() {
				const pubKey = keyPair.publicKey;
				return pubKey instanceof Uint8Array && !(pubKey instanceof Buffer) ? Buffer.from(pubKey) : pubKey;
			},
			get privateKey() {
				const privKey = keyPair.privateKey;
				if (privKey && !(privKey instanceof Buffer)) {
					return Buffer.from(privKey instanceof Uint8Array ? privKey : Buffer.from(privKey));
				}
				return privKey;
			},
			toWIF: keyPair.toWIF?.bind(keyPair),
			sign: keyPair.sign?.bind(keyPair),
		};
		return wrappedKeyPair as BitcoinjsKeyPair;
	}

	getAddress(index: number): string {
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

export default KeyPairDogePayments;
