import type { GetInfo as Req } from "../../../../../blockchain-link-types/src/messages";
import type { GetInfo as Res } from "../../../../../blockchain-link-types/src/responses";
import { throwError } from "../../../../../utils/src";

import { Api, blockheaderToBlockhash } from "../utils";

const getInfo: Api<Req, Res> = (client) => {
	const {
		url,
		coin,
		block: { hex, height },
		version: [_name, version],
	} = client.getInfo() || throwError("Client not initialized");

	return Promise.resolve({
		url,
		version,
		blockHeight: height,
		blockHash: blockheaderToBlockhash(hex),
		name: "Bitcoin",
		shortcut: coin,
		network: coin,
		testnet: coin === "REGTEST",
		decimals: 8,
	});
};

export default getInfo;
