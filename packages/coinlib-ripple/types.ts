import * as t from "io-ts";
import { extendCodec, Logger, instanceofCodec, nullable, Numeric, enumCodec } from "../ts-common/index.js";
import { BaseTransactionInfo, BaseUnsignedTransaction, BaseSignedTransaction, BaseBroadcastResult, CreateTransactionOptions, BaseConfig, Payport, FromTo } from "../coinlib-common/index.js";
import { FormattedTransactionType as RippleTransaction, RippleAPI } from "ripple-lib";
import { KeyPair } from "ripple-lib/dist/npm/transaction/types";
import { AccountRipplePayments } from "./AccountRipplePayments.js";

type PromiseValue<T> = T extends Promise<infer X> ? X : never;
type RippleLedger = PromiseValue<ReturnType<RippleAPI["getLedger"]>>;

export type { RippleTransaction, RippleLedger };
export { CreateTransactionOptions };

/**
 * Ripple address types supported by the XRP Ledger
 */
export enum RippleAddressType {
	/**
	 * Classic address format (r-prefixed)
	 * Example: rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh
	 * This is the traditional address format used in XRP
	 */
	Classic = "classic",

	/**
	 * X-address format (X-prefixed)
	 * Example: XVLhHMPHU98es4dbozjVtdWzVrDjtV18pX8yuPT7y4xaEHi
	 * This newer format combines the destination address and destination tag
	 * into a single string, eliminating the need for separate tag handling
	 */
	XAddress = "x-address",
}

export type AddressType = RippleAddressType;
export const AddressType = RippleAddressType;
export const AddressTypeT = enumCodec<AddressType>(AddressType, "AddressType");

export type TransactionInfoRaw = RippleTransaction & {
	currentLedger: RippleLedger;
};

export class RippleServerAPI extends RippleAPI {}

export const BaseRippleConfig = extendCodec(
	BaseConfig,
	{},
	{
		server: nullable(t.string),
		api: instanceofCodec(RippleServerAPI),
	},
	"BaseRippleConfig"
);
export type BaseRippleConfig = t.TypeOf<typeof BaseRippleConfig>;

export const RippleBalanceMonitorConfig = BaseRippleConfig;
export type RippleBalanceMonitorConfig = t.TypeOf<typeof RippleBalanceMonitorConfig>;

export const BaseRipplePaymentsConfig = extendCodec(
	BaseRippleConfig,
	{},
	{
		maxLedgerVersionOffset: t.number, // number of ledgers until a tx expires
	},
	"BaseRipplePaymentsConfig"
);
export type BaseRipplePaymentsConfig = t.TypeOf<typeof BaseRipplePaymentsConfig>;

export const HdRipplePaymentsConfig = extendCodec(
	BaseRipplePaymentsConfig,
	{
		hdKey: t.string, // xprv or xpub
	},
	"HdRipplePaymentsConfig"
);
export type HdRipplePaymentsConfig = t.TypeOf<typeof HdRipplePaymentsConfig>;

export const SeedRipplePaymentsConfig = extendCodec(
	BaseRipplePaymentsConfig,
	{
		seed: t.string,
	},
	"SeedRipplePaymentsConfig"
);
export type SeedRipplePaymentsConfig = t.TypeOf<typeof SeedRipplePaymentsConfig>;

export const UniPubKeyRipplePaymentsConfig = extendCodec(
	BaseRipplePaymentsConfig,
	{
		uniPubKey: t.string,
	},
	"UniPubKeyRipplePaymentsConfig"
);
export type UniPubKeyRipplePaymentsConfig = t.TypeOf<typeof UniPubKeyRipplePaymentsConfig>;

export const UHdRipplePaymentsConfig = t.union([SeedRipplePaymentsConfig, UniPubKeyRipplePaymentsConfig], "UHdRipplePaymentsConfig");
export type UHdRipplePaymentsConfig = t.TypeOf<typeof UHdRipplePaymentsConfig>;

export const RippleKeyPair = t.type(
	{
		publicKey: t.string,
		privateKey: t.string,
	},
	"RippleKeyPair"
);
export type RippleKeyPair = t.TypeOf<typeof RippleKeyPair>;

export const RippleSecretPair = t.type(
	{
		address: t.string,
		secret: t.string,
	},
	"RippleSecretPair"
);
export type RippleSecretPair = t.TypeOf<typeof RippleSecretPair>;

/**
 * address, or secret+address, or public+private key
 */
export const RippleAccountConfig = t.union([t.string, RippleSecretPair, RippleKeyPair], "RippleAccountConfig");
export type RippleAccountConfig = t.TypeOf<typeof RippleAccountConfig>;

export const AccountRipplePaymentsConfig = extendCodec(
	BaseRipplePaymentsConfig,
	{
		hotAccount: RippleAccountConfig,
		depositAccount: RippleAccountConfig,
	},
	"AccountRipplePaymentsConfig"
);
export type AccountRipplePaymentsConfig = t.TypeOf<typeof AccountRipplePaymentsConfig>;

export const RipplePaymentsConfig = t.union([HdRipplePaymentsConfig, UHdRipplePaymentsConfig, AccountRipplePaymentsConfig], "RipplePaymentsConfig");
export type RipplePaymentsConfig = t.TypeOf<typeof RipplePaymentsConfig>;

export const RippleUnsignedTransaction = extendCodec(
	BaseUnsignedTransaction,
	{
		amount: t.string,
		fee: t.string,
	},
	"RippleUnsignedTransaction"
);
export type RippleUnsignedTransaction = t.TypeOf<typeof RippleUnsignedTransaction>;

export const RippleSignedTransaction = extendCodec(
	BaseSignedTransaction,
	{
		id: t.string,
	},
	"RippleSignedTransaction"
);
export type RippleSignedTransaction = t.TypeOf<typeof RippleSignedTransaction>;

export const RippleTransactionInfo = extendCodec(
	BaseTransactionInfo,
	{
		confirmationNumber: nullable(t.string),
	},
	{},
	"RippleTransactionInfo"
);
export type RippleTransactionInfo = t.TypeOf<typeof RippleTransactionInfo>;

export const RippleBroadcastResult = extendCodec(
	BaseBroadcastResult,
	{
		rebroadcast: t.boolean,
		data: t.object,
	},
	"RippleBroadcastResult"
);
export type RippleBroadcastResult = t.TypeOf<typeof RippleBroadcastResult>;

export const RippleCreateTransactionOptions = extendCodec(
	CreateTransactionOptions,
	{},
	{
		maxLedgerVersionOffset: t.number,
	},
	"RippleCreateTransactionOptions"
);
export type RippleCreateTransactionOptions = t.TypeOf<typeof RippleCreateTransactionOptions>;

export type FromToWithPayport = FromTo & {
	fromPayport: Payport;
	toPayport: Payport;
};

export type RippleSignatory = {
	address: string;
	secret: string | KeyPair;
};
