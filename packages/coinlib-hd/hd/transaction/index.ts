import type { CoinShortcut, CoinInfo, NetworkType } from "../../hd/types";
import { signTransactionBitcoin } from "../../hd/transaction/bitcoin";
import { signTransactionRipple } from "../../hd/transaction/ripple";
import { signTransactionEthereum, swapTransactionEthereum } from "../../hd/transaction/ethereum";
import BlockchainLink from "../../../coinlib-link";

export const signTransaction = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	switch (coinInfo.paymentType) {
		case "ripple": {
			const data = await signTransactionRipple(coinInfo, privateKey, fromAddress, toAddress, amount, feeRate);
			return data;
		}

		case "stellar": {
			// return validateStellarAddress(address);
		}

		//    case "solana": {
		//       return validateSolanaAddress(address);
		//    }

		//    case "cardano": {
		//       return validateCardanoAddress(address);
		//    }

		case "ethereum": {
			const data = await signTransactionEthereum(coinInfo, privateKey, fromAddress, toAddress, amount, account);
			return data;
		}

		default:
			const data = await signTransactionBitcoin(coinInfo, privateKey, fromAddress, toAddress, amount, feeRate, account);
			return data;
	}
};

export const swapTransaction = async (
	privateKey: string,
	fromAddress: string,
	dataFromCoins: CoinInfo,
	dataToCoins: CoinInfo,
	amount: number | string,
	account: BlockchainLink,
	feeRate?: number | string
): Promise<{
	txid: string;
	hash: string;
}> => {
	switch (dataFromCoins.paymentType) {
		case "ethereum": {
			const data = await swapTransactionEthereum(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
			return data;
		}
		default:
			// For non-ethereum swaps, return a simple swapTx format
			throw new Error(`Swap is not supported for ${dataFromCoins.shortcut} to ${dataToCoins.shortcut}. Only ERC20 to ERC20, ETH to ERC20 and ERC20 to ETH are supported.`);
	}
};
