import type { CoinInfo, Transaction } from "../../../coinlib-hd/hd/types";
import { signTransactionBitcoin } from "../../../coinlib-hd/hd/transaction/bitcoin";
import { signTransactionRipple } from "../../../coinlib-hd/hd/transaction/ripple";
import { signTransactionStellar } from "../../../coinlib-hd/hd/transaction/stellar";
import { signTransactionSolana, stakeTransactionSolana } from "../../../coinlib-hd/hd/transaction/solana";
import { signTransactionCardano, stakeTransactionCardano, stakeStopTransactionCardano, stakeWithdrawalTransactionCardano } from "../../../coinlib-hd/hd/transaction/cardano";
import { signTransactionEthereum, swapTransactionEthereum, tokenTransactionEthereum } from "../../../coinlib-hd/hd/transaction/ethereum";
import BlockchainLink from "../../../coinlib-link";

export const signTransaction = async (
	coinInfo: CoinInfo,
	privateKey: string,
	fromAddress: string,
	toAddress: string,
	amount: number | string,
	feeRate: number | string,
	account: BlockchainLink,
	options?: {
		destinationTag?: string;
		stakePrivateKey?: string;
		stakeXpub?: string;
		xpub?: string;
	}
): Promise<Transaction> => {
	switch (coinInfo.paymentType) {
		case "ripple": {
			const data = await signTransactionRipple(privateKey, fromAddress, toAddress, amount, feeRate, account, options?.destinationTag);
			return data;
		}

		case "stellar": {
			const data = await signTransactionStellar(coinInfo, privateKey, fromAddress, toAddress, amount, feeRate, account, options?.destinationTag);
			return data;
		}

		case "solana": {
			const data = await signTransactionSolana(privateKey, fromAddress, toAddress, amount, feeRate, account);
			return data;
		}

		case "cardano": {
			const data = await signTransactionCardano(privateKey, fromAddress, toAddress, amount, feeRate, account, options);
			return data;
		}

		case "ethereum": {
			const data = await signTransactionEthereum(coinInfo, privateKey, fromAddress, toAddress, amount, account);
			return data;
		}

		default:
			const data = await signTransactionBitcoin(coinInfo, privateKey, fromAddress, toAddress, amount, feeRate, account);
			return data;
	}
};

export const tokenTransaction = async (type: "check-approval" | "approval" | "revoke", fromAddress: string, dataFromCoins: CoinInfo, account: BlockchainLink, privateKey?: string): Promise<any> => {
	switch (dataFromCoins.paymentType) {
		case "ethereum": {
			const data = await tokenTransactionEthereum(type, fromAddress, dataFromCoins, account, privateKey);
			return data as typeof type extends "check-approval" ? boolean : Transaction;
		}
		default:
			throw new Error(`Token transaction is not supported for ${dataFromCoins.shortcut}. Only Ethereum is supported.`);
	}
};

export const swapTransaction = async (privateKey: string, fromAddress: string, dataFromCoins: CoinInfo, dataToCoins: CoinInfo, amount: number | string, account: BlockchainLink): Promise<Transaction> => {
	switch (dataFromCoins.paymentType) {
		case "ethereum": {
			const data = await swapTransactionEthereum(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account);
			return data;
		}
		default:
			// For non-ethereum swaps, return a simple swapTx format
			throw new Error(`Swap is not supported for ${dataFromCoins.shortcut} to ${dataToCoins.shortcut}. Only ERC20 to ERC20, ETH to ERC20 and ERC20 to ETH are supported.`);
	}
};

export const stakeTransaction = async (
	dataFromCoins: CoinInfo,
	privateKey: string,
	fromAddress: string,
	feeRate: number | string,
	amount: number | string,
	account: BlockchainLink,
	options?: {
		// for cardano
		stakePrivateKey?: string;
		xpub?: string;
		poolId?: string;
		// for solana
		validatorAddress?: string;
	}
): Promise<Transaction> => {
	switch (dataFromCoins.paymentType) {
		case "cardano": {
			const data = await stakeTransactionCardano(privateKey, fromAddress, feeRate, amount, account, options);
			return data;
		}
		case "solana": {
			const data = await stakeTransactionSolana(privateKey, fromAddress, amount, account, options);
			return data;
		}
		default:
			throw new Error(`Stake is not supported for ${dataFromCoins.shortcut}. Only Solana or Cardano`);
	}
};

export const stakeStopTransaction = async (
	dataFromCoins: CoinInfo,
	paymentPrivateKey: string,
	paymentAddress: string,
	stakeAddress: string,
	account: BlockchainLink,
	options?: {
		// for cardano
		stakePrivateKey?: string;
		xpub?: string;
		// for solana
		validatorAddress?: string;
	}
): Promise<Transaction> => {
	switch (dataFromCoins.paymentType) {
		case "cardano": {
			const data = await stakeStopTransactionCardano(paymentPrivateKey, paymentAddress, stakeAddress, account, options);
			return data;
		}
		default:
			throw new Error(`Stake is not supported for ${dataFromCoins.shortcut}. Only Solana or Cardano`);
	}
};

export const stakeWithdrawalTransaction = async (
	dataFromCoins: CoinInfo,
	paymentPrivateKey: string,
	paymentAddress: string,
	stakeAddress: string,
	amount: number | string,
	account: BlockchainLink,
	options?: {
		// for cardano
		stakePrivateKey?: string;
		xpub?: string;
		// for solana
		validatorAddress?: string;
	}
): Promise<Transaction> => {
	switch (dataFromCoins.paymentType) {
		case "cardano": {
			const data = await stakeWithdrawalTransactionCardano(paymentPrivateKey, paymentAddress, stakeAddress, amount, account, options);
			return data;
		}
		default:
			throw new Error(`Stake is not supported for ${dataFromCoins.shortcut}. Only Solana or Cardano`);
	}
};
