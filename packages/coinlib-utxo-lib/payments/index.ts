// upstream: https://github.com/bitcoinjs/bitcoinjs-lib/blob/master/ts_src/payments/index.ts

export { p2data as embed } from "../../coinlib-utxo-lib/payments/embed";
export { p2ms } from "../../coinlib-utxo-lib/payments/p2ms";
export { p2pk } from "../../coinlib-utxo-lib/payments/p2pk";
export { p2pkh } from "../../coinlib-utxo-lib/payments/p2pkh";
export { p2sh } from "../../coinlib-utxo-lib/payments/p2sh";
export { p2tr } from "../../coinlib-utxo-lib/payments/p2tr";
export { p2wpkh } from "../../coinlib-utxo-lib/payments/p2wpkh";
export { p2wsh } from "../../coinlib-utxo-lib/payments/p2wsh";
export { sstxchange } from "../../coinlib-utxo-lib/payments/sstxchange";
export { sstxcommitment } from "../../coinlib-utxo-lib/payments/sstxcommitment";
export { sstxpkh } from "../../coinlib-utxo-lib/payments/sstxpkh";
export { sstxsh } from "../../coinlib-utxo-lib/payments/sstxsh";

// TODO
// witness commitment
