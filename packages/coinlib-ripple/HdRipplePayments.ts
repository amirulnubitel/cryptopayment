import { HdRipplePaymentsConfig, RippleSignatory } from "./types.js";
import { BaseRipplePayments } from "./BaseRipplePayments.js";
import { xprvToXpub, generateNewKeys, deriveSignatory } from "./bip44.js";
import { isValidXprv, isValidXpub } from "./helpers.js";

export class HdRipplePayments extends BaseRipplePayments<HdRipplePaymentsConfig> {
	readonly xprv: string | null;
	readonly xpub: string;
	readonly hotSignatory: RippleSignatory;
	readonly depositSignatory: RippleSignatory;

	constructor(config: HdRipplePaymentsConfig) {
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
		this.hotSignatory = deriveSignatory(config.hdKey, 0);
		this.depositSignatory = deriveSignatory(config.hdKey, 1);
	}

	static generateNewKeys = generateNewKeys;

	isReadOnly() {
		return this.xprv === null;
	}

	getPublicAccountConfig() {
		return {
			hdKey: xprvToXpub(this.config.hdKey),
		};
	}

	getAccountIds(): string[] {
		return [this.xpub];
	}

	getAccountId(index: number): string {
		return this.xpub;
	}

	getHotSignatory() {
		return this.hotSignatory;
	}

	getDepositSignatory() {
		return this.depositSignatory;
	}

	getKeyPair(index: number): { publicKey: string; privateKey?: string } | null {
		try {
			const signatory = deriveSignatory(this.config.hdKey, index);
			if (signatory && signatory.secret) {
				if (typeof signatory.secret === "object") {
					return {
						publicKey: signatory.secret.publicKey,
						privateKey: signatory.secret.privateKey,
					};
				}
			}
			return null;
		} catch (e) {
			return null;
		}
	}

	getPublicKey(index: number): string | null {
		try {
			const keyPair = this.getKeyPair(index);
			return keyPair ? keyPair.publicKey : null;
		} catch (e) {
			return null;
		}
	}
}
