import { PaymentsFactory } from "../coinlib-common/index.js";
import { assertType } from "../ts-common/index.js";

import { TronPaymentsConfig, HdTronPaymentsConfig, UHdTronPaymentsConfig, KeyPairTronPaymentsConfig, BaseTronPaymentsConfig } from "./types.js";
import { PACKAGE_NAME } from "./constants.js";
import { BaseTronPayments } from "./BaseTronPayments.js";
import { HdTronPayments } from "./HdTronPayments.js";
import { UHdTronPayments } from "./UHdTronPayments.js";
import { KeyPairTronPayments } from "./KeyPairTronPayments.js";
import { TronPaymentsUtils } from "./TronPaymentsUtils.js";

export class TronPaymentsFactory extends PaymentsFactory<BaseTronPaymentsConfig, TronPaymentsUtils, BaseTronPayments<BaseTronPaymentsConfig>> {
	readonly packageName = PACKAGE_NAME;

	newPayments(config: HdTronPaymentsConfig): HdTronPayments;
	newPayments(config: UHdTronPaymentsConfig): UHdTronPayments;
	newPayments(config: KeyPairTronPaymentsConfig): KeyPairTronPayments;
	newPayments(config: TronPaymentsConfig) {
		if (HdTronPaymentsConfig.is(config)) {
			return new HdTronPayments(config);
		}
		if (UHdTronPaymentsConfig.is(config)) {
			return new UHdTronPayments(config);
		}
		if (KeyPairTronPaymentsConfig.is(config)) {
			return new KeyPairTronPayments(config);
		}
		throw new Error(`Cannot instantiate ${this.packageName} for unsupported config`);
	}

	newUtils(config: BaseTronPaymentsConfig): TronPaymentsUtils {
		return new TronPaymentsUtils(assertType(BaseTronPaymentsConfig, config, "config"));
	}
}

export default TronPaymentsFactory;
