import { NetworkType } from "../../coinlib-common/index.js";
import { Logger, assertType, DelegateLogger } from "../../ts-common/index.js";
import { BlockbookBitcoin } from "../../coinlib-client/index.js";
import { BlockbookConnectedConfig, BlockbookServerAPI } from "./types.js";
import { resolveServer, retryIfDisconnected } from "./utils.js";

export abstract class BlockbookConnected {
	networkType: NetworkType;
	logger: Logger;
	api: BlockbookServerAPI;
	server: string[] | null;

	constructor(config: BlockbookConnectedConfig) {
		assertType(BlockbookConnectedConfig, config);
		this.networkType = config.network;
		this.logger = new DelegateLogger(config.logger, config.packageName);
		const { api, server } = resolveServer(config, this.logger);
		this.api = api;
		this.server = server;
	}

	getApi(): BlockbookBitcoin {
		if (this.server === null) {
			throw new Error("Cannot access blockbook network when configured with null server");
		}
		return this.api as BlockbookBitcoin;
	}

	async init(): Promise<void> {
		await this.getApi().connect();
	}

	async destroy(): Promise<void> {
		await this.getApi().disconnect();
	}

	/**
	 * Checks if the WebSocket connection is currently active and healthy
	 */
	isConnected(): boolean {
		try {
			const api = this.getApi();
			// Check if API has an isConnected method (some implementations do)
			if (typeof (api as any).isConnected === "function") {
				return (api as any).isConnected();
			}
			// Fallback: assume connected if API exists and server is configured
			return this.server !== null;
		} catch {
			return false;
		}
	}

	async _retryDced<T>(fn: () => Promise<T>, additionalRetryableErrors?: string[]): Promise<T> {
		await this._ensureConnection();
		return retryIfDisconnected(fn, this.getApi(), this.logger, additionalRetryableErrors);
	}

	/**
	 * Ensures WebSocket connection is properly established and ready for use.
	 * Implements progressive retry logic with connection health checks.
	 */
	private async _ensureConnection(maxAttempts: number = 3): Promise<void> {
		const api = this.getApi();

		// First, check if already connected and healthy
		if (typeof (api as any).isConnected === "function" && (api as any).isConnected()) {
			try {
				await this._verifyConnectionHealth(api);
				this.logger.debug("WebSocket connection already established and healthy");
				return;
			} catch (healthCheckError) {
				this.logger.debug("Existing connection failed health check, will reconnect");
				// Continue with reconnection attempts below
			}
		}

		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			try {
				this.logger.debug(`Establishing WebSocket connection (attempt ${attempt}/${maxAttempts})...`);

				// Attempt to connect
				await api.connect();

				// Progressive delay to allow WebSocket to stabilize
				const stabilizationDelay = Math.min(1000 * attempt, 5000); // 1s, 2s, 3s+ (max 5s)
				await new Promise((resolve) => setTimeout(resolve, stabilizationDelay));

				// Verify connection health with a lightweight API call
				try {
					await this._verifyConnectionHealth(api);
					this.logger.debug(`WebSocket connection established successfully (attempt ${attempt})`);
					return; // Success - exit immediately
				} catch (healthCheckError) {
					const errorMsg = healthCheckError instanceof Error ? healthCheckError.message : String(healthCheckError);
					this.logger.warn(`Connection health check failed on attempt ${attempt}: ${errorMsg}`);

					// Cleanup failed connection before retry
					try {
						await api.disconnect();
					} catch (disconnectError) {
						// Ignore disconnect errors during cleanup
					}

					if (attempt === maxAttempts) {
						throw healthCheckError;
					}
					// Continue to retry
				}
			} catch (connectionError) {
				const errorMsg = connectionError instanceof Error ? connectionError.message : String(connectionError);
				this.logger.warn(`Connection attempt ${attempt} failed: ${errorMsg}`);

				// Cleanup failed connection before retry
				try {
					await api.disconnect();
				} catch (disconnectError) {
					// Ignore disconnect errors during cleanup
				}

				if (attempt === maxAttempts) {
					throw new Error(`Failed to establish WebSocket connection after ${maxAttempts} attempts: ${errorMsg}`);
				}

				// Progressive backoff before retry
				const backoffDelay = Math.min(2000 * attempt, 10000); // 2s, 4s, 6s+ (max 10s)
				this.logger.debug(`Waiting ${backoffDelay}ms before retry...`);
				await new Promise((resolve) => setTimeout(resolve, backoffDelay));
			}
		}
	}

	/**
	 * Verifies WebSocket connection health by attempting a lightweight API call.
	 * This helps ensure the connection is not just established but actually functional.
	 */
	private async _verifyConnectionHealth(api: BlockbookBitcoin): Promise<void> {
		try {
			// Try getInfo as it's a lightweight operation that verifies the WebSocket is working
			await Promise.race([api.getInfo(), new Promise((_, reject) => setTimeout(() => reject(new Error("Connection health check timeout")), 10000))]);
		} catch (error) {
			// If health check fails, the connection might not be properly established
			const errorMsg = error instanceof Error ? error.message : String(error);
			throw new Error(`WebSocket connection health check failed: ${errorMsg}`);
		}
	}
}
