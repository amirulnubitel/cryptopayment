import { PaymentsFactory, StandardConnectionManager } from "../coinlib-common/index.js";
import { assertType } from "../ts-common/index.js";

import { BitcoinPaymentsConfig, HdBitcoinPaymentsConfig, UHdBitcoinPaymentsConfig, KeyPairBitcoinPaymentsConfig, MultisigBitcoinPaymentsConfig, BitcoinPaymentsUtilsConfig, BaseBitcoinPaymentsConfig, BitcoinBalanceMonitorConfig, BitcoinBaseConfig } from "./types.js";
import { BlockbookServerAPI } from "./bitcoinish/types.js";
import { PACKAGE_NAME } from "./constants.js";
import { BaseBitcoinPayments } from "./BaseBitcoinPayments.js";
import { BitcoinPaymentsUtils } from "./BitcoinPaymentsUtils.js";
import { HdBitcoinPayments } from "./HdBitcoinPayments.js";
import { UHdBitcoinPayments } from "./UHdBitcoinPayments.js";
import { KeyPairBitcoinPayments } from "./KeyPairBitcoinPayments.js";
import { MultisigBitcoinPayments } from "./MultisigBitcoinPayments.js";
import { BitcoinBalanceMonitor } from "./BitcoinBalanceMonitor.js";

export class BitcoinPaymentsFactory extends PaymentsFactory<BitcoinPaymentsUtilsConfig, BitcoinPaymentsUtils, BaseBitcoinPayments<BaseBitcoinPaymentsConfig>, BitcoinBalanceMonitor> {
	readonly packageName = PACKAGE_NAME;

	newPayments(config: BitcoinPaymentsConfig) {
		if (HdBitcoinPaymentsConfig.is(config)) {
			return new HdBitcoinPayments(config);
		}
		if (UHdBitcoinPaymentsConfig.is(config)) {
			return new UHdBitcoinPayments(config);
		}
		if (KeyPairBitcoinPaymentsConfig.is(config)) {
			return new KeyPairBitcoinPayments(config);
		}
		if (MultisigBitcoinPaymentsConfig.is(config)) {
			return new MultisigBitcoinPayments(config);
		}
		throw new Error(`Cannot instantiate ${this.packageName} for unsupported config`);
	}

	newUtils(config: BitcoinPaymentsUtilsConfig) {
		return new BitcoinPaymentsUtils(assertType(BitcoinPaymentsUtilsConfig, config, "config"));
	}

	hasBalanceMonitor = true;
	newBalanceMonitor(config: BitcoinBalanceMonitorConfig) {
		return new BitcoinBalanceMonitor(assertType(BitcoinBalanceMonitorConfig, config, "config"));
	}

	connectionManager = new StandardConnectionManager<BlockbookServerAPI, BitcoinBaseConfig>();
}

export default BitcoinPaymentsFactory;
