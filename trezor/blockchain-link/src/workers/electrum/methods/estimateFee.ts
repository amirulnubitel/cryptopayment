import type { EstimateFee as Req } from "../../../../../blockchain-link-types/src/messages";
import type { EstimateFee as Res } from "../../../../../blockchain-link-types/src/responses";

import { Api, btcToSat } from "../utils";

const estimateFee: Api<Req, Res> = (client, payload) => Promise.all((payload.blocks || []).map((num) => client.request("blockchain.estimatefee", num).then((btc: any) => ({ feePerUnit: btcToSat(btc) }))));

export default estimateFee;
