import type { GetTransaction as Req } from "../../../../../blockchain-link-types/src/messages";
import type { GetTransaction as Res } from "../../../../../blockchain-link-types/src/responses";
import { transformTransaction } from "../../../../../blockchain-link-utils/src/blockbook";

import { Api, getTransactions } from "../utils";

const getTransaction: Api<Req, Res> = async (client, payload) => {
	const [tx] = await getTransactions(client, [{ tx_hash: payload, height: -1 }]);

	return transformTransaction(tx);
};

export default getTransaction;
