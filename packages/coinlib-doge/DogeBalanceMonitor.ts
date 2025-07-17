import { DogePaymentsUtils } from "./DogePaymentsUtils.js";
import { bitcoinish } from "../coinlib-bitcoin/index.js";
import { DogeBalanceMonitorConfig } from "./types.js";
import { toBitcoinishConfig } from "./utils.js";

export class DogeBalanceMonitor extends bitcoinish.BitcoinishBalanceMonitor {
	constructor(config: DogeBalanceMonitorConfig) {
		super({
			...toBitcoinishConfig(config),
			utils: new DogePaymentsUtils(config),
		});
	}
}
