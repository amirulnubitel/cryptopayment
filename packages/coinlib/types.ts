import * as t from "io-ts";
import { extendCodec, Logger } from "../ts-common/index.js";
import { NetworkTypeT, SupportedCoinPaymentsSymbol } from "../coinlib-common/index.js";
import { TronPaymentsConfig, BaseTronPaymentsConfig, TronPaymentsUtils } from "../coinlib-tron/index.js";
import { RipplePaymentsConfig, BaseRipplePaymentsConfig, RipplePaymentsUtils } from "../coinlib-ripple/index.js";
import { StellarPaymentsConfig, BaseStellarPaymentsConfig, StellarPaymentsUtils } from "../coinlib-stellar/index.js";
import { BitcoinPaymentsConfig, BaseBitcoinPaymentsConfig, BitcoinPaymentsUtils } from "../coinlib-bitcoin/index.js";
import { EthereumPaymentsConfig, BaseEthereumPaymentsConfig, EthereumPaymentsUtils } from "../coinlib-ethereum/index.js";
import { LitecoinPaymentsConfig, BaseLitecoinPaymentsConfig, LitecoinPaymentsUtils } from "../coinlib-litecoin/index.js";
import { BitcoinCashPaymentsConfig, BaseBitcoinCashPaymentsConfig, BitcoinCashPaymentsUtils } from "../coinlib-bitcoin-cash/index.js";
import { DogePaymentsConfig, BaseDogePaymentsConfig, DogePaymentsUtils } from "../coinlib-doge/index.js";

export { SupportedCoinPaymentsSymbol };

export type CoinPaymentsUtilsClasses = {
	TRX: TronPaymentsUtils;
	XRP: RipplePaymentsUtils;
	XLM: StellarPaymentsUtils;
	BTC: BitcoinPaymentsUtils;
	ETH: EthereumPaymentsUtils;
	LTC: LitecoinPaymentsUtils;
	BCH: BitcoinCashPaymentsUtils;
	DOGE: DogePaymentsUtils;
};

export const basePaymentsConfigCodecs = {
	TRX: BaseTronPaymentsConfig,
	XRP: BaseRipplePaymentsConfig,
	XLM: BaseStellarPaymentsConfig,
	BTC: BaseBitcoinPaymentsConfig,
	ETH: BaseEthereumPaymentsConfig,
	LTC: BaseLitecoinPaymentsConfig,
	BCH: BaseBitcoinCashPaymentsConfig,
	DOGE: BaseDogePaymentsConfig,
};

export const CoinPaymentsBaseConfigs = t.type(basePaymentsConfigCodecs, "CoinPaymentsBaseConfigs");
export type CoinPaymentsBaseConfigs = t.TypeOf<typeof CoinPaymentsBaseConfigs>;

export const paymentsConfigCodecs = {
	TRX: TronPaymentsConfig,
	XRP: RipplePaymentsConfig,
	XLM: StellarPaymentsConfig,
	BTC: BitcoinPaymentsConfig,
	ETH: EthereumPaymentsConfig,
	LTC: LitecoinPaymentsConfig,
	BCH: BitcoinCashPaymentsConfig,
	DOGE: DogePaymentsConfig,
};
export const CoinPaymentsConfigs = t.type(paymentsConfigCodecs, "CoinPaymentsConfigs");
export type CoinPaymentsConfigs = t.TypeOf<typeof CoinPaymentsConfigs>;

export type CoinPaymentsPartialConfigs = {
	[T in SupportedCoinPaymentsSymbol]?: Partial<CoinPaymentsConfigs[T]>;
};
export const CoinPaymentsPartialConfigs = t.partial(basePaymentsConfigCodecs, "CoinPaymentsPartialConfigs") as t.Type<CoinPaymentsPartialConfigs>;

export const CoinPaymentsConfig = extendCodec(
	CoinPaymentsPartialConfigs,
	{},
	{
		network: NetworkTypeT,
		logger: Logger,
		seed: t.string,
		skipInitialInstantiation: t.boolean,
	},
	"CoinPaymentsConfig"
);
export type CoinPaymentsConfig = t.TypeOf<typeof CoinPaymentsConfig>;
