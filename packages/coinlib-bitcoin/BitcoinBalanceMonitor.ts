import { BitcoinPaymentsUtils } from "./BitcoinPaymentsUtils.js";
import { BitcoinishBalanceMonitor } from "./bitcoinish/BitcoinishBalanceMonitor.js";
import { BitcoinBalanceMonitorConfig } from "./types.js";
import { toBitcoinishConfig } from "./utils.js";

export class BitcoinBalanceMonitor extends BitcoinishBalanceMonitor {
	constructor(config: BitcoinBalanceMonitorConfig) {
		super({
			...toBitcoinishConfig(config),
			utils: new BitcoinPaymentsUtils(config),
		});
	}
}
