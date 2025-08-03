import { PaymentsFactory, StandardConnectionManager } from "../coinlib-common/index.js";
import { assertType } from "../ts-common/index.js";
import { bitcoinish } from "../coinlib-bitcoin/index.js";

import { DogePaymentsConfig, HdDogePaymentsConfig, UHdDogePaymentsConfig, KeyPairDogePaymentsConfig, MultisigDogePaymentsConfig, DogePaymentsUtilsConfig, BaseDogePaymentsConfig, DogeBalanceMonitorConfig, DogeBaseConfig } from "./types.js";
import { PACKAGE_NAME } from "./constants.js";
import { BaseDogePayments } from "./BaseDogePayments.js";
import { DogePaymentsUtils } from "./DogePaymentsUtils.js";
import { HdDogePayments } from "./HdDogePayments.js";
import { UHdDogePayments } from "./UHdDogePayments.js";
import { KeyPairDogePayments } from "./KeyPairDogePayments.js";
import { MultisigDogePayments } from "./MultisigDogePayments.js";
import { DogeBalanceMonitor } from "./DogeBalanceMonitor.js";

export class DogePaymentsFactory extends PaymentsFactory<DogePaymentsUtilsConfig, DogePaymentsUtils, BaseDogePayments<BaseDogePaymentsConfig>, DogeBalanceMonitor> {
	readonly packageName = PACKAGE_NAME;

	newPayments(config: DogePaymentsConfig) {
		if (HdDogePaymentsConfig.is(config)) {
			return new HdDogePayments(config);
		}
		if (UHdDogePaymentsConfig.is(config)) {
			return new UHdDogePayments(config);
		}
		if (KeyPairDogePaymentsConfig.is(config)) {
			return new KeyPairDogePayments(config);
		}
		if (MultisigDogePaymentsConfig.is(config)) {
			return new MultisigDogePayments(config);
		}
		throw new Error(`Cannot instantiate ${this.packageName} for unsupported config`);
	}

	newUtils(config: DogePaymentsUtilsConfig) {
		return new DogePaymentsUtils(assertType(DogePaymentsUtilsConfig, config, "config"));
	}

	hasBalanceMonitor = true;
	newBalanceMonitor(config: DogeBalanceMonitorConfig) {
		return new DogeBalanceMonitor(assertType(DogeBalanceMonitorConfig, config, "config"));
	}

	connectionManager = new StandardConnectionManager<bitcoinish.BlockbookServerAPI, DogeBaseConfig>();
}

export default DogePaymentsFactory;
