import _ from "lodash";
import { assertType } from "../ts-common/index.js";
import { PUBLIC_CONFIG_OMIT_FIELDS, bitcoinish } from "../coinlib-bitcoin/index.js";

import { isValidXprv as isValidXprvHelper, isValidXpub as isValidXpubHelper, validateHdKey, xprvToXpub, deriveAddress, HDNode, deriveHDNode, deriveKeyPair } from "./bip44.js";
import { HdBitcoinCashPaymentsConfig } from "./types.js";
import { SinglesigBitcoinCashPayments } from "./SinglesigBitcoinCashPayments.js";
import { DEFAULT_DERIVATION_PATH, DEFAULT_ADDRESS_FORMAT } from "./constants.js";

export class HdBitcoinCashPayments extends SinglesigBitcoinCashPayments<HdBitcoinCashPaymentsConfig> {
	readonly derivationPath: string;
	readonly xpub: string;
	readonly xprv: string | null;
	readonly hdNode: HDNode;

	constructor(private config: HdBitcoinCashPaymentsConfig) {
		super(config);
		assertType(HdBitcoinCashPaymentsConfig, config);
		this.derivationPath = config.derivationPath || DEFAULT_DERIVATION_PATH;

		if (this.isValidXpub(config.hdKey)) {
			this.xpub = config.hdKey;
			this.xprv = null;
		} else if (this.isValidXprv(config.hdKey)) {
			this.xpub = xprvToXpub(config.hdKey, this.derivationPath, this.bitcoinjsNetwork);
			this.xprv = config.hdKey;
		} else {
			const providedPrefix = config.hdKey.slice(0, 4);
			const xpubPrefix = bitcoinish.bip32MagicNumberToPrefix(this.bitcoinjsNetwork.bip32.public);
			const xprvPrefix = bitcoinish.bip32MagicNumberToPrefix(this.bitcoinjsNetwork.bip32.private);
			let reason = "";
			if (providedPrefix !== xpubPrefix && providedPrefix !== xprvPrefix) {
				reason = ` with prefix ${providedPrefix} but expected ${xprvPrefix} or ${xpubPrefix}`;
			} else {
				reason = ` (${validateHdKey(config.hdKey, this.bitcoinjsNetwork)})`;
			}
			throw new Error(`Invalid ${this.networkType} hdKey provided to bitcoin payments config${reason}`);
		}
		this.hdNode = deriveHDNode(config.hdKey, this.derivationPath, this.bitcoinjsNetwork);
	}

	isValidXprv(xprv: string) {
		return xprv.startsWith("xprv") ? isValidXprvHelper(xprv) : isValidXprvHelper(xprv, this.bitcoinjsNetwork);
	}

	isValidXpub(xpub: string) {
		return xpub.startsWith("xpub") ? isValidXpubHelper(xpub) : isValidXpubHelper(xpub, this.bitcoinjsNetwork);
	}

	getFullConfig(): HdBitcoinCashPaymentsConfig {
		return {
			...this.config,
			network: this.networkType,
			derivationPath: this.derivationPath,
		};
	}

	getPublicConfig(): HdBitcoinCashPaymentsConfig {
		return {
			..._.omit(this.getFullConfig(), PUBLIC_CONFIG_OMIT_FIELDS),
			hdKey: this.xpub,
		};
	}

	getAccountId(index: number): string {
		return this.xpub;
	}

	getAccountIds(index?: number): string[] {
		return [this.xpub];
	}

	getAddress(index: number): string {
		return deriveAddress(this.hdNode, index, this.networkType, this.validAddressFormat ?? DEFAULT_ADDRESS_FORMAT);
	}

	getKeyPair(index: number) {
		return deriveKeyPair(this.hdNode, index, this.bitcoinjsNetwork);
	}
}
