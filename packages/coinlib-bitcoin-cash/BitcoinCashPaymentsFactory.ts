import { PaymentsFactory, StandardConnectionManager } from "../coinlib-common/index.js";
import { assertType } from "../ts-common/index.js";
import { bitcoinish } from "../coinlib-bitcoin/index.js";

import {
	BitcoinCashPaymentsConfig,
	HdBitcoinCashPaymentsConfig,
	UHdBitcoinCashPaymentsConfig,
	KeyPairBitcoinCashPaymentsConfig,
	MultisigBitcoinCashPaymentsConfig,
	BitcoinCashPaymentsUtilsConfig,
	BaseBitcoinCashPaymentsConfig,
	BitcoinCashBalanceMonitorConfig,
	BitcoinCashBaseConfig,
} from "./types.js";
import { PACKAGE_NAME } from "./constants.js";
import { BaseBitcoinCashPayments } from "./BaseBitcoinCashPayments.js";
import { BitcoinCashPaymentsUtils } from "./BitcoinCashPaymentsUtils.js";
import { HdBitcoinCashPayments } from "./HdBitcoinCashPayments.js";
import { UHdBitcoinCashPayments } from "./UHdBitcoinCashPayments.js";
import { KeyPairBitcoinCashPayments } from "./KeyPairBitcoinCashPayments.js";
import { MultisigBitcoinCashPayments } from "./MultisigBitcoinCashPayments.js";
import { BitcoinCashBalanceMonitor } from "./BitcoinCashBalanceMonitor.js";

export class BitcoinCashPaymentsFactory extends PaymentsFactory<BitcoinCashPaymentsUtilsConfig, BitcoinCashPaymentsUtils, BaseBitcoinCashPayments<BaseBitcoinCashPaymentsConfig>, BitcoinCashBalanceMonitor> {
	readonly packageName = PACKAGE_NAME;

	newPayments(config: BitcoinCashPaymentsConfig) {
		if (HdBitcoinCashPaymentsConfig.is(config)) {
			return new HdBitcoinCashPayments(config);
		}
		if (UHdBitcoinCashPaymentsConfig.is(config)) {
			return new UHdBitcoinCashPayments(config);
		}
		if (KeyPairBitcoinCashPaymentsConfig.is(config)) {
			return new KeyPairBitcoinCashPayments(config);
		}
		if (MultisigBitcoinCashPaymentsConfig.is(config)) {
			return new MultisigBitcoinCashPayments(config);
		}
		throw new Error(`Cannot instantiate ${this.packageName} for unsupported config`);
	}

	newUtils(config: BitcoinCashPaymentsUtilsConfig) {
		return new BitcoinCashPaymentsUtils(assertType(BitcoinCashPaymentsUtilsConfig, config, "config"));
	}

	hasBalanceMonitor = true;
	newBalanceMonitor(config: BitcoinCashBalanceMonitorConfig) {
		return new BitcoinCashBalanceMonitor(assertType(BitcoinCashBalanceMonitorConfig, config, "config"));
	}

	connectionManager = new StandardConnectionManager<bitcoinish.BlockbookServerAPI, BitcoinCashBaseConfig>();
}

export default BitcoinCashPaymentsFactory;
