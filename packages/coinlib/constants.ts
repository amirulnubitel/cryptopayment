import { TronPaymentsFactory } from "../coinlib-tron/index.js";
import { RipplePaymentsFactory } from "../coinlib-ripple/index.js";
import { StellarPaymentsFactory } from "../coinlib-stellar/index.js";
import { BitcoinPaymentsFactory } from "../coinlib-bitcoin/index.js";
import { EthereumPaymentsFactory } from "../coinlib-ethereum/index.js";
import { LitecoinPaymentsFactory } from "../coinlib-litecoin/index.js";
import { BitcoinCashPaymentsFactory } from "../coinlib-bitcoin-cash/index.js";
import { DogePaymentsFactory } from "../coinlib-doge/index.js";

export { SUPPORTED_NETWORK_SYMBOLS } from "../coinlib-common/index.js";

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
