import { HdStellarPaymentsConfig } from "./types.js";
import { generateMnemonic, deriveSignatory, deriveSignatoryByPath } from "./bip44.js";
import { AccountStellarPayments } from "./AccountStellarPayments.js";
import * as Stellar from "@stellar/stellar-sdk";

export class HdStellarPayments extends AccountStellarPayments {
	readonly seed: string | null;

	constructor({ seed, derivationPath, ...config }: HdStellarPaymentsConfig) {
		let { hotAccount, depositAccount } = config;
		if (!hotAccount) {
			hotAccount = derivationPath ? deriveSignatoryByPath(seed, derivationPath, 0) : deriveSignatory(seed, 0);
		}
		if (!depositAccount) {
			depositAccount = derivationPath ? deriveSignatoryByPath(seed, derivationPath, 1) : deriveSignatory(seed, 1);
		}
		super({
			...config,
			hotAccount,
			depositAccount,
		});
		this.seed = seed?.length > 0 ? seed : null;
	}

	getKeyPair(index: number): { publicKey: string; privateKey?: string } {
		const signatory = index === 0 ? this.hotSignatory : this.depositSignatory;
		return {
			publicKey: signatory.address, // In Stellar, the address is the public key
			privateKey: signatory.secret || undefined,
		};
	}

	getPublicKey(index: number): string {
		const signatory = index === 0 ? this.hotSignatory : this.depositSignatory;
		return signatory.address; // In Stellar, the address is the public key
	}

	static generateMnemonic = generateMnemonic;
}
