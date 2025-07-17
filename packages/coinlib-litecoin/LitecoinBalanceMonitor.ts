import { LitecoinPaymentsUtils } from "./LitecoinPaymentsUtils.js";
import { bitcoinish } from "../coinlib-bitcoin/index.js";
import { LitecoinBalanceMonitorConfig } from "./types.js";
import { toBitcoinishConfig } from "./utils.js";

export class LitecoinBalanceMonitor extends bitcoinish.BitcoinishBalanceMonitor {
	constructor(config: LitecoinBalanceMonitorConfig) {
		super({
			...toBitcoinishConfig(config),
			utils: new LitecoinPaymentsUtils(config),
		});
	}
}
