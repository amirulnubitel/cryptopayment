// Ethereum worker implementation (using blockbook for EVM chains)
import { BlockbookWorker } from "../blockbook/index";

export class EthereumWorker extends BlockbookWorker {
	// Ethereum uses blockbook, so we can extend the blockbook worker
	// with Ethereum-specific transformations if needed
}
