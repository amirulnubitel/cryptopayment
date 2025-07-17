import { PaymentsFactory, StandardConnectionManager } from "../coinlib-common/index.js";
import { assertType } from "../ts-common/index.js";
import { bitcoinish } from "../coinlib-bitcoin/index.js";

import { LitecoinPaymentsConfig, HdLitecoinPaymentsConfig, UHdLitecoinPaymentsConfig, KeyPairLitecoinPaymentsConfig, MultisigLitecoinPaymentsConfig, LitecoinPaymentsUtilsConfig, BaseLitecoinPaymentsConfig, LitecoinBalanceMonitorConfig, LitecoinBaseConfig } from "./types.js";
import { PACKAGE_NAME } from "./constants.js";
import { BaseLitecoinPayments } from "./BaseLitecoinPayments.js";
import { LitecoinPaymentsUtils } from "./LitecoinPaymentsUtils.js";
import { HdLitecoinPayments } from "./HdLitecoinPayments.js";
import { UHdLitecoinPayments } from "./UHdLitecoinPayments.js";
import { KeyPairLitecoinPayments } from "./KeyPairLitecoinPayments.js";
import { MultisigLitecoinPayments } from "./MultisigLitecoinPayments.js";
import { LitecoinBalanceMonitor } from "./LitecoinBalanceMonitor.js";

export class LitecoinPaymentsFactory extends PaymentsFactory<LitecoinPaymentsUtilsConfig, LitecoinPaymentsUtils, BaseLitecoinPayments<BaseLitecoinPaymentsConfig>, LitecoinBalanceMonitor> {
	readonly packageName = PACKAGE_NAME;

	newPayments(config: LitecoinPaymentsConfig) {
		if (HdLitecoinPaymentsConfig.is(config)) {
			return new HdLitecoinPayments(config);
		}
		if (UHdLitecoinPaymentsConfig.is(config)) {
			return new UHdLitecoinPayments(config);
		}
		if (KeyPairLitecoinPaymentsConfig.is(config)) {
			return new KeyPairLitecoinPayments(config);
		}
		if (MultisigLitecoinPaymentsConfig.is(config)) {
			return new MultisigLitecoinPayments(config);
		}
		throw new Error(`Cannot instantiate ${this.packageName} for unsupported config`);
	}

	newUtils(config: LitecoinPaymentsUtilsConfig) {
		return new LitecoinPaymentsUtils(assertType(LitecoinPaymentsUtilsConfig, config, "config"));
	}

	hasBalanceMonitor = true;
	newBalanceMonitor(config: LitecoinBalanceMonitorConfig) {
		return new LitecoinBalanceMonitor(assertType(LitecoinBalanceMonitorConfig, config, "config"));
	}

	connectionManager = new StandardConnectionManager<bitcoinish.BlockbookServerAPI, LitecoinBaseConfig>();
}

export default LitecoinPaymentsFactory;
