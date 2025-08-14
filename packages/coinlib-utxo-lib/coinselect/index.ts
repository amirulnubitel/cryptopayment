import { anyOf, sortByScore } from "../../coinlib-utxo-lib/coinselect/coinselectUtils";
import { accumulative } from "../../coinlib-utxo-lib/coinselect/inputs/accumulative";
import { branchAndBound } from "../../coinlib-utxo-lib/coinselect/inputs/branchAndBound";
import { split } from "../../coinlib-utxo-lib/coinselect/outputs/split";
import { tryConfirmed } from "../../coinlib-utxo-lib/coinselect/tryconfirmed";
import { CoinSelectRequest } from "../../coinlib-utxo-lib/types";

export function coinselect({ inputs, outputs, feeRate, ...options }: CoinSelectRequest) {
	if (options.sendMaxOutputIndex >= 0) {
		return split(inputs, outputs, feeRate, options);
	}

	const sortedInputs = options.sortingStrategy === "none" ? inputs : inputs.sort(sortByScore(feeRate));

	const algorithm = tryConfirmed(anyOf([branchAndBound, accumulative]), options);

	return algorithm(sortedInputs, outputs, feeRate, options);
}
