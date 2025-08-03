import { HdTronPayments } from "./HdTronPayments.js";
import { UHdTronPaymentsConfig, SeedPaymentConfig } from "./types.js";
import { determineHdNode } from "../coinlib-common/index.js";
import _ from "lodash";
import { UHD_PAYMENTS_CONFIG_OMIT_FIELDS } from "./constants.js";

export class UHdTronPayments extends HdTronPayments {
	readonly seed: string | null;

	constructor(config: UHdTronPaymentsConfig) {
		let hdKey: string;
		let seed: string | null = null;
		if (SeedPaymentConfig.is(config)) {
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

export default UHdTronPayments;
