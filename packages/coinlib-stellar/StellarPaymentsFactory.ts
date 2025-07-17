import { PaymentsFactory, StandardConnectionManager } from "../coinlib-common/index.js";
import { assertType } from "../ts-common/index.js";

import { StellarPaymentsConfig, HdStellarPaymentsConfig, UHdStellarPaymentsConfig, AccountStellarPaymentsConfig, BaseStellarPaymentsConfig, StellarBalanceMonitorConfig, BaseStellarConfig } from "./types.js";
import { PACKAGE_NAME } from "./constants.js";
import { BaseStellarPayments } from "./BaseStellarPayments.js";
import { HdStellarPayments } from "./HdStellarPayments.js";
import { UHdStellarPayments } from "./UHdStellarPayments.js";
import { AccountStellarPayments } from "./AccountStellarPayments.js";
import { StellarPaymentsUtils } from "./StellarPaymentsUtil.js";
import { StellarBalanceMonitor } from "./StellarBalanceMonitor.js";

export class StellarPaymentsFactory extends PaymentsFactory<BaseStellarConfig, StellarPaymentsUtils, BaseStellarPayments<BaseStellarConfig>, StellarBalanceMonitor> {
	readonly packageName = PACKAGE_NAME;

	newPayments(config: UHdStellarPaymentsConfig): UHdStellarPayments;
	newPayments(config: HdStellarPaymentsConfig): HdStellarPayments;
	newPayments(config: AccountStellarPaymentsConfig): AccountStellarPayments;
	newPayments(config: StellarPaymentsConfig) {
		// UHdStellarPaymentsConfig is child of HdStellarPaymentsConfig, so it should has higher priority
		// Because parent cannot be assigned to child
		if (UHdStellarPaymentsConfig.is(config)) {
			return new UHdStellarPayments(config);
		}
		if (AccountStellarPaymentsConfig.is(config)) {
			return new AccountStellarPayments(config);
		}
		if (HdStellarPaymentsConfig.is(config)) {
			return new HdStellarPayments(config);
		}
		throw new Error(`Cannot instantiate ${this.packageName} for unsupported config`);
	}

	newUtils(config: BaseStellarPaymentsConfig) {
		return new StellarPaymentsUtils(assertType(BaseStellarPaymentsConfig, config, "config"));
	}

	hasBalanceMonitor = true;
	newBalanceMonitor(config: StellarBalanceMonitorConfig) {
		return new StellarBalanceMonitor(assertType(StellarBalanceMonitorConfig, config, "config"));
	}

	connectionManager = new StandardConnectionManager();
}

export default StellarPaymentsFactory;
