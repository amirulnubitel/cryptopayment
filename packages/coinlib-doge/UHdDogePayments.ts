import _ from "lodash";
import { assertType } from "../ts-common/index.js";
import { UHD_PAYMENTS_CONFIG_OMIT_FIELDS } from "../coinlib-bitcoin/index.js";
import { determineHdNode } from "../coinlib-common/index.js";
import { HdDogePayments } from "./HdDogePayments.js";
import { SeedDogePaymentsConfig, UHdDogePaymentsConfig } from "./types.js";

export class UHdDogePayments extends HdDogePayments {
	readonly seed: string | null = null;

	constructor(config: UHdDogePaymentsConfig) {
		assertType(UHdDogePaymentsConfig, config);
		let hdKey: string;
		let seed: string | null = null;
		if (SeedDogePaymentsConfig.is(config)) {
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
