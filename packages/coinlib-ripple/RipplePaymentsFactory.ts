import { PaymentsFactory, StandardConnectionManager } from "../coinlib-common/index.js";
import { assertType } from "../ts-common/index.js";

import { RipplePaymentsConfig, HdRipplePaymentsConfig, UHdRipplePaymentsConfig, AccountRipplePaymentsConfig, BaseRipplePaymentsConfig, RippleBalanceMonitorConfig, BaseRippleConfig, RippleServerAPI } from "./types.js";
import { PACKAGE_NAME } from "./constants.js";
import { BaseRipplePayments } from "./BaseRipplePayments.js";
import { HdRipplePayments } from "./HdRipplePayments.js";
import { UHdRipplePayments } from "./UHdRipplePayments.js";
import { AccountRipplePayments } from "./AccountRipplePayments.js";
import { RipplePaymentsUtils } from "./RipplePaymentsUtils.js";
import { RippleBalanceMonitor } from "./RippleBalanceMonitor.js";
import { RippleConnected } from "./RippleConnected.js";

export class RipplePaymentsFactory extends PaymentsFactory<BaseRippleConfig, RipplePaymentsUtils, BaseRipplePayments<BaseRippleConfig>, RippleBalanceMonitor> {
	readonly packageName = PACKAGE_NAME;

	newPayments(config: HdRipplePaymentsConfig): HdRipplePayments;
	newPayments(config: UHdRipplePaymentsConfig): UHdRipplePayments;
	newPayments(config: AccountRipplePaymentsConfig): AccountRipplePayments;
	newPayments(config: RipplePaymentsConfig) {
		if (AccountRipplePaymentsConfig.is(config)) {
			return new AccountRipplePayments(config);
		}
		if (HdRipplePaymentsConfig.is(config)) {
			return new HdRipplePayments(config);
		}
		if (UHdRipplePaymentsConfig.is(config)) {
			return new UHdRipplePayments(config);
		}
		throw new Error(`Cannot instantiate ${this.packageName} for unsupported config`);
	}

	newUtils(config: BaseRipplePaymentsConfig) {
		return new RipplePaymentsUtils(assertType(BaseRipplePaymentsConfig, config, "config"));
	}

	hasBalanceMonitor = true;
	newBalanceMonitor(config: RippleBalanceMonitorConfig) {
		return new RippleBalanceMonitor(assertType(RippleBalanceMonitorConfig, config, "config"));
	}

	connectionManager = new StandardConnectionManager<RippleServerAPI, BaseRippleConfig>();
}

export default RipplePaymentsFactory;
