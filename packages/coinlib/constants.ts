import { TronPaymentsFactory } from "../coinlib-tron";
import { RipplePaymentsFactory } from "../coinlib-ripple";
import { StellarPaymentsFactory } from "../coinlib-stellar";
import { BitcoinPaymentsFactory } from "../coinlib-bitcoin";
import { EthereumPaymentsFactory } from "../coinlib-ethereum";
import { LitecoinPaymentsFactory } from "../coinlib-litecoin";
import { BitcoinCashPaymentsFactory } from "../coinlib-bitcoin-cash";
import { DogePaymentsFactory } from "../coinlib-doge";

export { SUPPORTED_NETWORK_SYMBOLS } from "../coinlib-common";

export const PAYMENTS_FACTORIES = {
	TRX: new TronPaymentsFactory(),
	XRP: new RipplePaymentsFactory(),
	XLM: new StellarPaymentsFactory(),
	BTC: new BitcoinPaymentsFactory(),
	ETH: new EthereumPaymentsFactory(),
	LTC: new LitecoinPaymentsFactory(),
	BCH: new BitcoinCashPaymentsFactory(),
	DOGE: new DogePaymentsFactory(),
};
