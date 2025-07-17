import _ from "lodash";
import { UHdRipplePaymentsConfig, SeedRipplePaymentsConfig, RippleSignatory } from "./types.js";
import { determineHdNode } from "../coinlib-common/index.js";
import { HdRipplePayments } from "./HdRipplePayments.js";
import { UHD_PAYMENTS_CONFIG_OMIT_FIELDS } from "./constants.js";

export class UHdRipplePayments extends HdRipplePayments {
	readonly seed: string | null;

	constructor(config: UHdRipplePaymentsConfig) {
		let hdKey: string;
		let seed: string | null = null;
		if (SeedRipplePaymentsConfig.is(config)) {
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
