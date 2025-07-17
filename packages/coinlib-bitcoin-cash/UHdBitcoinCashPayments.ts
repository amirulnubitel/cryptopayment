import _ from "lodash";
import { assertType } from "../ts-common/index.js";
import { UHD_PAYMENTS_CONFIG_OMIT_FIELDS } from "../coinlib-bitcoin/index.js";
import { determineHdNode } from "../coinlib-common/index.js";

import { SeedBitcoinCashPaymentsConfig, UHdBitcoinCashPaymentsConfig } from "./types.js";
import { HdBitcoinCashPayments } from "./HdBitcoinCashPayments.js";

export class UHdBitcoinCashPayments extends HdBitcoinCashPayments {
	readonly seed: string | null;
	constructor(config: UHdBitcoinCashPaymentsConfig) {
		assertType(UHdBitcoinCashPaymentsConfig, config);
		let hdKey: string;
		let seed: string | null = null;
		if (SeedBitcoinCashPaymentsConfig.is(config)) {
			seed = config.seed;
			const rootNode = determineHdNode(seed);
			hdKey = rootNode.toBase58();
		} else {
			hdKey = config.uniPubKey;
		}
		super({
			..._.omit(config, UHD_PAYMENTS_CONFIG_OMIT_FIELDS),
			hdKey,
		});
		this.seed = seed;
	}
}
