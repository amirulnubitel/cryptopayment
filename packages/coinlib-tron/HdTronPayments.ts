import { BaseTronPayments } from "./BaseTronPayments.js";
import { HdTronPaymentsConfig } from "./types.js";
import { deriveAddress, derivePrivateKey, derivePublicKey, xprvToXpub, generateNewKeys } from "./bip44.js";
import { Payport } from "../coinlib-common/index.js";
import { isValidXprv, isValidXpub, isValidAddress } from "./helpers.js";
import _ from "lodash";
import { PUBLIC_CONFIG_OMIT_FIELDS } from "./constants.js";

export class HdTronPayments extends BaseTronPayments<HdTronPaymentsConfig> {
	readonly xprv: string | null;
	readonly xpub: string;

	constructor(private readonly config: HdTronPaymentsConfig) {
		super(config);
		if (isValidXprv(config.hdKey)) {
			this.xprv = config.hdKey;
			this.xpub = xprvToXpub(this.xprv);
		} else if (isValidXpub(config.hdKey)) {
			this.xprv = null;
			this.xpub = config.hdKey;
		} else {
			throw new Error("Account must be a valid xprv or xpub");
		}
	}

	static generateNewKeys = generateNewKeys;

	getXpub(): string {
		return this.xpub;
	}

	getFullConfig(): HdTronPaymentsConfig {
		return this.config;
	}

	getPublicConfig(): HdTronPaymentsConfig {
		return {
			..._.omit(this.config, PUBLIC_CONFIG_OMIT_FIELDS),
			hdKey: this.getXpub(),
		};
	}

	getAccountId(index: number): string {
		return this.getXpub();
	}

	getAccountIds(): string[] {
		return [this.getXpub()];
	}

	async getPayport(index: number): Promise<Payport> {
		const xpub = this.getXpub();
		const address = deriveAddress(xpub, index);
		if (!isValidAddress(address)) {
			// This should never happen
			throw new Error(`Cannot get address ${index} - validation failed for derived address`);
		}
		return { address };
	}

	async getPrivateKey(index: number): Promise<string> {
		if (!this.xprv) {
			throw new Error(`Cannot get private key ${index} - HdTronPayments was created with an xpub`);
		}
		return derivePrivateKey(this.xprv, index);
	}

	getKeyPair(index: number): { privateKey?: string; publicKey: string } {
		const publicKey = derivePublicKey(this.xpub, index);
		let privateKey: string | undefined;

		if (this.xprv) {
			try {
				privateKey = derivePrivateKey(this.xprv, index);
			} catch (e) {
				// If we can't get private key, just return public key
			}
		}

		return {
			publicKey,
			...(privateKey && { privateKey }),
		};
	}

	async getPublicKey(index: number): Promise<string> {
		return derivePublicKey(this.xpub, index);
	}
}

export default HdTronPayments;
