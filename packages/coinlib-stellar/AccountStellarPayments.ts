import { AccountStellarPaymentsConfig, StellarSignatory, StellarAccountConfig, PartialStellarSignatory } from "./types.js";
import { BaseStellarPayments } from "./BaseStellarPayments.js";
import { assertType } from "../ts-common/index.js";
import { isValidAddress, isValidSecret } from "./helpers.js";
import * as Stellar from "@stellar/stellar-sdk";

export class AccountStellarPayments extends BaseStellarPayments<AccountStellarPaymentsConfig> {
	readOnly: boolean = false;
	readonly hotSignatory: StellarSignatory;
	readonly depositSignatory: StellarSignatory;

	constructor(config: AccountStellarPaymentsConfig) {
		super(config);
		assertType(AccountStellarPaymentsConfig, config);
		this.hotSignatory = this.accountConfigToSignatory(config.hotAccount);
		this.depositSignatory = this.accountConfigToSignatory(config.depositAccount);
	}

	accountConfigToSignatory(accountConfig: StellarAccountConfig): StellarSignatory {
		if (PartialStellarSignatory.is(accountConfig)) {
			if (!accountConfig.secret) {
				if (!accountConfig.address) {
					throw new Error("Invalid StellarSecretPair, either secret or address required");
				}
				this.readOnly = true;
				return {
					address: accountConfig.address,
					secret: "",
				};
			}
			const keyPair = Stellar.Keypair.fromSecret(accountConfig.secret);
			return {
				address: keyPair.publicKey(),
				secret: keyPair.secret(),
			};
		} else if (isValidAddress(accountConfig)) {
			this.readOnly = true;
			return {
				address: accountConfig,
				secret: "",
			};
		} else if (isValidSecret(accountConfig)) {
			const keyPair = Stellar.Keypair.fromSecret(accountConfig);
			return {
				address: keyPair.publicKey(),
				secret: keyPair.secret(),
			};
		}
		throw new Error("Invalid stellar account config provided to stellar payments");
	}

	isReadOnly() {
		return this.readOnly;
	}

	getPublicAccountConfig(): AccountStellarPaymentsConfig {
		return {
			hotAccount: this.hotSignatory.address,
			depositAccount: this.depositSignatory.address,
		};
	}

	getAccountIds(): string[] {
		return [this.hotSignatory.address, this.depositSignatory.address];
	}

	getAccountId(index: number): string {
		if (index < 0) {
			throw new Error(`Invalid stellar payments accountId index ${index}`);
		}
		if (index === 0) {
			return this.hotSignatory.address;
		}
		return this.depositSignatory.address;
	}

	getHotSignatory() {
		return this.hotSignatory;
	}

	getDepositSignatory() {
		return this.depositSignatory;
	}
}
