import { KeyPairEthereumPayments } from "../index.js";
import { KeyPairErc20PaymentsConfig } from "../types.js";
import { BaseErc20Payments } from "./BaseErc20Payments.js";
import { applyMixins } from "./mixins.js";

export class KeyPairErc20Payments {
	// } extends BaseErc20Payments<KeyPairErc20PaymentsConfig> {
	//  constructor(config: KeyPairErc20PaymentsConfig) {
	//    super(config)
	//  }
}
applyMixins(KeyPairErc20Payments, [BaseErc20Payments, KeyPairEthereumPayments]);

export default KeyPairErc20Payments;
