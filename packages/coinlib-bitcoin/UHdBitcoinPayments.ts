import _ from "lodash";
import { assertType } from "../ts-common/index.js";
import { determineHdNode } from "../coinlib-common/index.js";
import { UHdBitcoinPaymentsConfig, SeedBitcoinPaymentsConfig } from "./types.js";
import { HdBitcoinPayments } from "./HdBitcoinPayments.js";
import { UHD_PAYMENTS_CONFIG_OMIT_FIELDS } from "./constants.js";

export class UHdBitcoinPayments extends HdBitcoinPayments {
	readonly seed: string | null;

	constructor(config: UHdBitcoinPaymentsConfig) {
		assertType(UHdBitcoinPaymentsConfig, config);
		let hdKey: string;
		let seed: string | null = null;
		if (SeedBitcoinPaymentsConfig.is(config)) {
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
