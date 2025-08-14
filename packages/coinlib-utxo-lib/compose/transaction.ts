import { CoinSelectSuccess, ComposeChangeAddress, ComposeFinalOutput, ComposeInput, ComposeRequest, ComposedTransaction, TransactionInputOutputSortingStrategy } from "../../coinlib-utxo-lib/types";
import { bip69SortingStrategy } from "../../coinlib-utxo-lib/compose/sorting/bip69SortingStrategy";
import { noneSortingStrategy } from "../../coinlib-utxo-lib/compose/sorting/noneSortingStrategy";
import { randomSortingStrategy } from "../../coinlib-utxo-lib/compose/sorting/randomSortingStrategy";
import { SortingStrategy } from "../../coinlib-utxo-lib/compose/sorting/sortingStrategy";

const strategyMap: Record<TransactionInputOutputSortingStrategy, SortingStrategy> = {
	bip69: bip69SortingStrategy,
	none: noneSortingStrategy,
	random: randomSortingStrategy,
};

export function createTransaction<Input extends ComposeInput, Change extends ComposeChangeAddress>(request: ComposeRequest<Input, ComposeFinalOutput, Change>, result: CoinSelectSuccess): ComposedTransaction<Input, ComposeFinalOutput, Change> {
	const convertedInputs = result.inputs.map((input) => request.utxos[input.i]);

	return strategyMap[request.sortingStrategy]({ result, request, convertedInputs });
}
