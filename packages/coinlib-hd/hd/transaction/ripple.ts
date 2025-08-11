import { validateRippleAddress } from "../../hd/address/ripple";
import type { CoinInfo } from "../../hd/types";

export const signTransactionRipple = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string): Promise<any> => {
	const addressType = validateRippleAddress(fromAddress).isValid;

	return "";
};
