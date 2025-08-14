import { validateAndParseRequest } from "../../coinlib-utxo-lib/compose/request";
import { getErrorResult, getResult } from "../../coinlib-utxo-lib/compose/result";
import { coinselect } from "../../coinlib-utxo-lib/coinselect";
import { ComposeChangeAddress, ComposeInput, ComposeOutput, ComposeRequest, ComposeResult } from "../../coinlib-utxo-lib/types";

export function composeTx<Input extends ComposeInput, Output extends ComposeOutput, Change extends ComposeChangeAddress>(request: ComposeRequest<Input, Output, Change>): ComposeResult<Input, Output, Change> {
	const coinselectRequest = validateAndParseRequest(request);
	if ("error" in coinselectRequest) {
		return coinselectRequest;
	}

	try {
		const result = coinselect(coinselectRequest);

		return getResult(request, coinselectRequest, result);
	} catch (error) {
		return getErrorResult(error);
	}
}
