// Cardano/Blockfrost worker implementation
import { BaseWorker } from "../BaseWorker";

export class BlockfrostWorker extends BaseWorker<any> {
	protected isConnected(api: any): api is any {
		return !!api;
	}

	protected async tryConnect(url: string): Promise<any> {
		// Placeholder for Blockfrost connection
		return { url, connected: true };
	}

	disconnect() {
		this.cleanup();
	}
}
