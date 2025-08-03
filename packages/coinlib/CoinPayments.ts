import crypto from "crypto";
import { assertType, Logger } from "../ts-common/index.js";
import { PaymentsFactory, AnyPayments, NetworkType, bip32, bip39, keysOf } from "../coinlib-common/index.js";
import { CoinPaymentsConfig, SupportedCoinPaymentsSymbol, paymentsConfigCodecs, CoinPaymentsPartialConfigs } from "./types.js";
import { SUPPORTED_NETWORK_SYMBOLS, PAYMENTS_FACTORIES } from "./constants.js";
import { COIN_CONFIG, NetworkCoinConfig, CoinSupportInfo, getAllSupportedCoins, getCoinInfo, getTokensForCurrency, getBaseCurrencies, isSymbolSupported, getCoinsByBaseCurrency, validateCoinNetworkSupport, getNetworkSummary } from "../coinlib-types/index.js";

function addSeedIfNecessary(network: SupportedCoinPaymentsSymbol, seed: Buffer, config: any): any {
	const configCodec = paymentsConfigCodecs[network];

	// Try configurations in order of preference
	const configs = [config, { ...config, seed: seed.toString("hex") }, { ...config, hdKey: bip32.fromSeed(seed).toBase58() }];

	for (const cfg of configs) {
		if (configCodec.is(cfg)) return cfg;
	}

	throw new Error(`Invalid config provided for ${network}`);
}

export class CoinPayments {
	readonly payments: { [A in SupportedCoinPaymentsSymbol]?: AnyPayments } = {};
	readonly accountIds: string[];
	readonly network: NetworkType;
	readonly logger: Logger;
	private readonly seedBuffer?: Buffer;
	private readonly coinConfig = COIN_CONFIG;

	constructor(public readonly config: CoinPaymentsConfig) {
		assertType(CoinPaymentsConfig, config);
		this.network = config.network || NetworkType.Mainnet;
		this.logger = config.logger || console;
		this.seedBuffer = this.initializeSeedBuffer(config.seed);
		this.accountIds = this.initializePayments();
	}

	private initializeSeedBuffer(seed?: string): Buffer | undefined {
		if (!seed) return undefined;
		return seed.includes(" ") ? bip39.mnemonicToSeedSync(seed) : Buffer.from(seed, "hex");
	}

	private initializePayments(): string[] {
		if (this.config.skipInitialInstantiation) return [];

		const accountIdSet = new Set<string>();

		SUPPORTED_NETWORK_SYMBOLS.forEach((networkSymbol) => {
			const networkConfig = this.config[networkSymbol];
			if (!networkConfig && !this.seedBuffer) return;

			const networkPayments = this.newPayments(networkSymbol, networkConfig);
			this.payments[networkSymbol] = networkPayments;
			networkPayments.getAccountIds().forEach((id) => accountIdSet.add(id));
		});

		return Array.from(accountIdSet);
	}

	/** Get the global payments factory for a network */
	static getFactory(networkSymbol: SupportedCoinPaymentsSymbol): PaymentsFactory {
		const paymentsFactory = PAYMENTS_FACTORIES[networkSymbol];
		if (!paymentsFactory) {
			throw new Error(`No payment factory configured for network symbol ${networkSymbol}`);
		}
		return paymentsFactory;
	}

	private newPayments(networkSymbol: SupportedCoinPaymentsSymbol, partialConfig: any): AnyPayments {
		let paymentsConfig = { ...partialConfig };

		if (this.seedBuffer) {
			paymentsConfig = addSeedIfNecessary(networkSymbol, this.seedBuffer, paymentsConfig || {});
		}

		// Add network and logger from config
		Object.assign(paymentsConfig, {
			network: this.config.network,
			logger: this.config.logger,
		});

		assertType(paymentsConfigCodecs[networkSymbol] as any, paymentsConfig, `${networkSymbol} config`);
		return CoinPayments.getFactory(networkSymbol).newPayments(paymentsConfig);
	}

	getPublicConfig(): CoinPaymentsConfig {
		return keysOf(this.payments).reduce((o, k) => {
			const publicConfig = this.forNetwork(k).getPublicConfig();
			// Ensure we don't accidentally expose sensitive fields
			if (publicConfig.seed) {
				delete publicConfig.seed;
			}
			if (publicConfig.hdKey && publicConfig.hdKey.startsWith("xprv")) {
				delete publicConfig.hdKey;
			}
			o[k] = publicConfig;
			return o;
		}, {} as any);
	}

	getAccountIds(): string[] {
		return this.accountIds;
	}

	forNetwork<T extends SupportedCoinPaymentsSymbol>(networkSymbol: T, extraConfig?: CoinPaymentsPartialConfigs[T]): AnyPayments {
		const getCoinInfo = this.getCoinInfo(networkSymbol);
		if (!getCoinInfo) {
			throw new Error(`Unsupported network symbol: ${networkSymbol}`);
		}
		const payments = this.payments[getCoinInfo.currency];
		if (!payments) {
			throw new Error(`No payments interface configured for network ${networkSymbol}`);
		}

		if (getCoinInfo.isToken && !extraConfig) {
			return this.newPayments(getCoinInfo.currency, {
				...payments.getFullConfig(),
				tokenAddress: getCoinInfo.tokenAddress,
				symbol: getCoinInfo.symbol,
				name: getCoinInfo.name,
				decimals: getCoinInfo.decimals,
				masterAddress: getCoinInfo.tokenAddress,
			});
		}

		if (extraConfig) {
			return this.newPayments(networkSymbol, {
				...payments.getFullConfig(),
				...extraConfig,
			});
		}
		return payments;
	}

	getSpecificPayments<T extends SupportedCoinPaymentsSymbol>(networkSymbol: T, networkConfig: CoinPaymentsPartialConfigs[T]): AnyPayments {
		return this.newPayments(networkSymbol, networkConfig);
	}

	isNetworkSupported(networkSymbol: string): networkSymbol is SupportedCoinPaymentsSymbol {
		return SupportedCoinPaymentsSymbol.is(networkSymbol);
	}

	isNetworkConfigured(networkSymbol: string): boolean {
		return isSymbolSupported(this.network, networkSymbol, this.coinConfig);
	}

	private getRootFromSeed(): any {
		if (!this.seedBuffer) {
			throw new Error("Seed missing from CoinPayments");
		}
		return bip32.fromSeed(this.seedBuffer);
	}

	getFingerprint(): string {
		const root = this.getRootFromSeed();
		return Buffer.from(root.fingerprint).toString("hex");
	}

	getRawSignerId(): string {
		const root = this.getRootFromSeed();
		const { publicKey, chainCode } = root.derivePath("m/45'");
		return crypto.createHash("sha256").update(chainCode).update(publicKey).digest("hex");
	}

	getAllSupportedCoins(): CoinSupportInfo[] {
		return getAllSupportedCoins(this.network, this.coinConfig);
	}

	getCoinInfo(symbol: string): CoinSupportInfo | null {
		return getCoinInfo(this.network, symbol, this.coinConfig);
	}

	getTokensForCurrency(currency: string): CoinSupportInfo[] {
		return getTokensForCurrency(this.network, currency, this.coinConfig);
	}

	getBaseCurrencies(): CoinSupportInfo[] {
		return getBaseCurrencies(this.network, this.coinConfig);
	}

	getCoinsByBaseCurrency(): Record<string, CoinSupportInfo[]> {
		return getCoinsByBaseCurrency(this.network, this.coinConfig);
	}

	validateCoinNetworkSupport(symbol: string): {
		isSupported: boolean;
		message?: string;
		coinInfo?: CoinSupportInfo;
	} {
		return validateCoinNetworkSupport(symbol, this.network, this.coinConfig);
	}

	getNetworkSummary(): {
		mainnet: { supported: CoinSupportInfo[]; total: number };
		testnet: { supported: CoinSupportInfo[]; total: number };
	} {
		return getNetworkSummary(this.coinConfig);
	}

	getCoinConfig(): NetworkCoinConfig {
		return this.coinConfig;
	}

	searchCoins(query: string): CoinSupportInfo[] {
		const lowerQuery = query.toLowerCase();
		return this.getAllSupportedCoins().filter((coin) => [coin.name, coin.symbol, coin.currency].some((field) => field.toLowerCase().includes(lowerQuery)));
	}

	private static readonly DERIVATION_PATHS: Record<string, string> = {
		BTC: "m/44'/0'/0'",
		ETH: "m/44'/60'/0'",
		LTC: "m/44'/2'/0'",
		BCH: "m/44'/145'/0'",
		DOGE: "m/44'/3'/0'",
		XRP: "m/44'/144'/0'",
		XLM: "m/44'/148'/0'",
		TRX: "m/44'/195'/0'",
	};

	getCoinWithDerivationInfo(symbol: string, change: number = 0, addressIndex: number = 0): string {
		const coinInfo = this.getCoinInfo(symbol);
		if (!coinInfo) throw new Error(`Unsupported coin symbol: ${symbol}`);

		const basePath = CoinPayments.DERIVATION_PATHS[coinInfo.currency] || "m/44'/0'/0'";
		return `${basePath}/${change}/${addressIndex}`;
	}
}

export default CoinPayments;
