import _ from "lodash";
import { assertType } from "../ts-common/index.js";
import { UHD_PAYMENTS_CONFIG_OMIT_FIELDS } from "../coinlib-bitcoin/index.js";
import { determineHdNode } from "../coinlib-common/index.js";
import { UHdLitecoinPaymentsConfig, SeedLitecoinPaymentsConfig } from "./types.js";
import { HdLitecoinPayments } from "./HdLitecoinPayments.js";

export class UHdLitecoinPayments extends HdLitecoinPayments {
	readonly seed: string | null;

	constructor(config: UHdLitecoinPaymentsConfig) {
		assertType(UHdLitecoinPaymentsConfig, config);
		let hdKey: string;
		let seed: string | null = null;
		if (SeedLitecoinPaymentsConfig.is(config)) {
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
