import * as address from "coinlib-utxo-lib/address";
import * as bip32 from "coinlib-utxo-lib/bip32";
import * as bufferutils from "coinlib-utxo-lib/bufferutils";
import { composeTx } from "coinlib-utxo-lib/compose";
import * as crypto from "coinlib-utxo-lib/crypto";
import { toCashAddress } from "coinlib-utxo-lib/bchUtils";
import { deriveAddresses, BIP32_PURPOSES, getXpubOrDescriptorInfo, getPubkeyToPayment } from "coinlib-utxo-lib/derivation";
import { discovery } from "coinlib-utxo-lib/discovery";
import * as networks from "coinlib-utxo-lib/networks";
import * as payments from "coinlib-utxo-lib/payments";
import * as script from "coinlib-utxo-lib/script";

export { Transaction } from "coinlib-utxo-lib/transaction";

export { getPubkeyToPayment, BIP32_PURPOSES, toCashAddress, address, bip32, bufferutils, crypto, payments, script, networks, composeTx, deriveAddresses, getXpubOrDescriptorInfo, discovery };

export type { PaymentType } from "coinlib-utxo-lib/derivation";
export type { ComposeInput, ComposeOutput, ComposeChangeAddress, ComposeRequest, ComposeResult, ComposeResultNonFinal, ComposeResultError, ComposeResultFinal, ComposedTransaction, CoinSelectPaymentType } from "coinlib-utxo-lib/types";
export type { Network } from "coinlib-utxo-lib/networks";
export type { BIP32Interface } from "coinlib-utxo-lib/bip32";
export type { TransactionInputOutputSortingStrategy } from "coinlib-utxo-lib/types/compose";
