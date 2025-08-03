import * as bitcoin from "bitcoinjs-lib";
import { BitcoinjsKeyPair, DogeSignedTransaction, SinglesigDogePaymentsConfig, DogeUnsignedTransaction, SinglesigAddressType } from "./types.js";
import { bitcoinish, AddressType } from "../coinlib-bitcoin/index.js";
import { BaseDogePayments } from "./BaseDogePayments.js";
import { SINGLESIG_ADDRESS_TYPE } from "./constants.js";

export abstract class SinglesigDogePayments<Config extends SinglesigDogePaymentsConfig> extends BaseDogePayments<Config> {
	addressType: SinglesigAddressType;
	abstract getKeyPair(index: number): BitcoinjsKeyPair;

	constructor(config: SinglesigDogePaymentsConfig) {
		super(config);
		this.addressType = config.addressType || SINGLESIG_ADDRESS_TYPE;
	}

	getPaymentScript(index: number): bitcoin.payments.Payment {
		return bitcoinish.getSinglesigPaymentScript(this.bitcoinjsNetwork, this.addressType, this.getKeyPair(index).publicKey);
	}

	signMultisigTransaction(tx: DogeUnsignedTransaction): DogeSignedTransaction {
		return bitcoinish.signMultisigTransaction(tx, this);
	}

	async signTransaction(tx: DogeUnsignedTransaction): Promise<DogeSignedTransaction> {
		return bitcoinish.signTransaction(tx, this);
	}

	getSupportedAddressTypes(): AddressType[] {
		return [AddressType.Legacy];
	}

	getRequiredSignatureCounts(): { m: number; n: number } {
		return { m: 1, n: 1 };
	}
}
