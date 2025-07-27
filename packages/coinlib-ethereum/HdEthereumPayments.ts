import { BaseEthereumPayments } from "./BaseEthereumPayments.js";
import { HdEthereumPaymentsConfig, EthereumSignatory } from "./types.js";
import { EthereumBIP44 } from "./bip44.js";
import { Payport } from "../coinlib-common/index.js";
import _ from "lodash";
import { PUBLIC_CONFIG_OMIT_FIELDS } from "./constants.js";

export class HdEthereumPayments extends BaseEthereumPayments<HdEthereumPaymentsConfig> {
	readonly xprv: string | null;
	readonly xpub: string;
	readonly derivationPath: string;
	private readonly bip44: EthereumBIP44;

	constructor(config: HdEthereumPaymentsConfig) {
		super(config);
		this.derivationPath = config.derivationPath ?? this.networkConstants.defaultDerivationPath;
		this.bip44 = EthereumBIP44.fromXKey(config.hdKey, this.derivationPath);
		this.xprv = this.bip44.getXPrivateKey();
		this.xpub = this.bip44.getXPublicKey();
	}

	static generateNewKeys(derivationPath?: string): EthereumSignatory {
		return EthereumBIP44.generateNewKeys(derivationPath).getSignatory(0);
	}

	getXpub(): string {
		return this.xpub;
	}

	getPublicConfig(): HdEthereumPaymentsConfig {
		return {
			..._.omit(this.getFullConfig(), PUBLIC_CONFIG_OMIT_FIELDS),
			depositKeyIndex: this.depositKeyIndex,
			hdKey: this.getXpub(),
			derivationPath: this.derivationPath,
		};
	}

	getAccountId(): string {
		return this.getXpub();
	}

	getAccountIds(): string[] {
		return [this.getXpub()];
	}

	async getPayport(index: number): Promise<Payport> {
		const address = this.bip44.getAddress(index);
		if (!this.isValidAddress(address)) {
			// This should never happen
			throw new Error(`Cannot get address ${index} - validation failed for derived address`);
		}
		return { address: this.standardizeAddressOrThrow(address) };
	}

	async getPrivateKey(index: number): Promise<string> {
		if (!this.xprv) {
			throw new Error(`Cannot get private key ${index} - HdEthereumPayments was created with an xpub`);
		}

		const privateKey = this.bip44.getPrivateKey(index);
		if (!privateKey) {
			throw new Error(`Failed to derive private key ${index}`);
		}
		return privateKey;
	}

	/**
	 * Gets a key pair (public key and private key) for the given index
	 * @param index The index of the key pair to retrieve
	 * @returns An object containing publicKey and privateKey (if available)
	 */
	getKeyPair(index: number): { publicKey: string; privateKey?: string } {
		const publicKey = this.bip44.getPublicKey(index);

		let privateKey: string | undefined;
		if (this.xprv) {
			try {
				const derivedPrivateKey = this.bip44.getPrivateKey(index);
				privateKey = derivedPrivateKey || undefined;
			} catch (e) {
				// Private key not available (probably xpub-only wallet)
			}
		}

		return {
			publicKey,
			privateKey,
		};
	}
}

export default HdEthereumPayments;
