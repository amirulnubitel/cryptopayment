// Main entry point for coinlib-sdk
export * from "coinlib";
export { default } from "coinlib/CoinPayments";
export { CoinPayments } from "coinlib/CoinPayments";
export type { CoinPaymentsConfig } from "coinlib/CoinPayments";

// Re-export types that users might need
export type { CoinShortcut, NetworkType, DerivedAccountInfo, CoinInfo } from "coinlib-hd/hd/types";

export type { MnemonicWordCount, MnemonicValidationResult, MnemonicLanguage } from "coinlib-hd/mnemonic/types";

export type { SocksProxyAgentOptions, ServerInfo, AccountInfo, Transaction, TokenInfo } from "coinlib-link-types/common";

export type { AccountInfoParams } from "coinlib-link-types";
