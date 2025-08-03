import type { GetBlockHash as Req } from "../../../../../blockchain-link-types/src/messages";
import type { GetBlockHash as Res } from "../../../../../blockchain-link-types/src/responses";

import { Api, blockheaderToBlockhash } from "../utils";

const getBlockHash: Api<Req, Res> = async (client, payload) => {
	const blockheader = await client.request("blockchain.block.header", payload);

	return blockheaderToBlockhash(blockheader);
};

export default getBlockHash;
