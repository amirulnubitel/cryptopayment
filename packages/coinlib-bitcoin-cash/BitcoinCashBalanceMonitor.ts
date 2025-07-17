import { BitcoinCashPaymentsUtils } from "./BitcoinCashPaymentsUtils.js";
import { bitcoinish } from "../coinlib-bitcoin/index.js";
import { BitcoinCashBalanceMonitorConfig } from "./types.js";
import { toBitcoinishConfig } from "./utils.js";

export class BitcoinCashBalanceMonitor extends bitcoinish.BitcoinishBalanceMonitor {
	constructor(config: BitcoinCashBalanceMonitorConfig) {
		super({
			...toBitcoinishConfig(config),
			utils: new BitcoinCashPaymentsUtils(config),
		});
	}
}
