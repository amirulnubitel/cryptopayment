import { NetworkType } from "../coinlib-common/index.js";
import { RippleAPI } from "ripple-lib";
import { Logger, assertType, DelegateLogger, isString } from "../ts-common/index.js";
import promiseRetry from "promise-retry";
import { BaseRippleConfig, RippleServerAPI } from "./types.js";
import { PACKAGE_NAME, DEFAULT_NETWORK, DEFAULT_TESTNET_SERVER, DEFAULT_MAINNET_SERVER, MAX_API_CALL_RETRIES, RETRYABLE_ERRORS, CONNECTION_ERRORS, getAvailableServers } from "./constants.js";
import * as rippleKeypairs from "ripple-keypairs";

// Make ripple-keypairs globally available for ripple-lib
(global as any).rippleKeypairs = rippleKeypairs;

export abstract class RippleConnected {
	networkType: NetworkType;
	logger: Logger;
	api: RippleAPI;
	server: string | null;

	constructor(config: BaseRippleConfig = {}) {
		assertType(BaseRippleConfig, config);
		this.networkType = config.network || DEFAULT_NETWORK;
		this.logger = new DelegateLogger(config.logger, PACKAGE_NAME);
		const { api, server } = this.resolveRippleServer(config, this.networkType);
		this.api = api;
		this.server = server;
	}

	resolveRippleServer(config: BaseRippleConfig, network: NetworkType): { api: RippleServerAPI; server: string | null } {
		let { server, api } = config;
		if (api) {
			return {
				api,
				server: (api.connection as any)._url || "",
			};
		}
		if (typeof server === "undefined") {
			// Use the first server from the array as default, with fallback logic handled elsewhere
			const serverArray = network === NetworkType.Testnet ? DEFAULT_TESTNET_SERVER : DEFAULT_MAINNET_SERVER;
			server = Array.isArray(serverArray) ? serverArray[0] : serverArray;
		}
		if (isString(server)) {
			const api = new RippleServerAPI({
				server,
			});
			api.on("error", (errorCode, errorMessage) => {
				this.logger.warn(`ripple api error ${errorCode}: ${errorMessage}`);
			});
			api.on("connected", () => {
				this.logger.debug("ripple api connected");
			});
			api.on("disconnected", (code) => {
				// code - [close code](https://developer.mozilla.org/en-US/docs/Web/API/CloseEvent) sent by the server
				// will be 1000 if this was normal closure
				this.logger.warn(`ripple api disconnected, code: ${code}`);
			});
			return {
				api,
				server,
			};
		} else {
			// null server arg -> offline mode
			return {
				api: new RippleServerAPI(),
				server: null,
			};
		}
	}

	async init(): Promise<void> {
		if (!this.api.isConnected()) {
			await this.api.connect();
		}
	}

	async destroy(): Promise<void> {
		if (this.api.isConnected()) {
			await this.api.disconnect();
		}
	}

	async _retryDced<T>(fn: () => Promise<T>): Promise<T> {
		const availableServers = getAvailableServers(this.networkType);
		let lastError: any;

		// Try each available server
		for (let serverIndex = 0; serverIndex < availableServers.length; serverIndex++) {
			const currentServer = availableServers[serverIndex];

			// Switch to new server if not the first attempt
			if (serverIndex > 0) {
				this.logger.log(`Switching to backup server: ${currentServer}`);
				if (this.api.isConnected()) {
					await this.api.disconnect();
				}
				// Create new API instance with different server
				const newApi = new RippleServerAPI({ server: currentServer });
				newApi.on("error", (errorCode, errorMessage) => {
					this.logger.warn(`ripple api error ${errorCode}: ${errorMessage}`);
				});
				newApi.on("connected", () => {
					this.logger.debug("ripple api connected");
				});
				newApi.on("disconnected", (code) => {
					this.logger.warn(`ripple api disconnected, code: ${code}`);
				});
				this.api = newApi;
				this.server = currentServer;
			}

			// Try current server with retry logic
			try {
				return await promiseRetry(
					(retry, attempt) => {
						return fn().catch(async (e) => {
							const eName = e ? e.constructor.name : "";
							if (RETRYABLE_ERRORS.includes(eName)) {
								if (CONNECTION_ERRORS.includes(eName)) {
									this.logger.log(`Connection error on server ${currentServer}, attempt ${attempt}/${MAX_API_CALL_RETRIES}: ${e.toString()}`);
									if (this.api.isConnected()) {
										await this.api.disconnect();
									}
									await this.api.connect();
								} else {
									this.logger.log(`Retryable error on server ${currentServer}, attempt ${attempt}/${MAX_API_CALL_RETRIES}: ${e.toString()}`);
								}
								retry(e);
							}
							throw e;
						});
					},
					{
						retries: MAX_API_CALL_RETRIES,
					}
				);
			} catch (error) {
				lastError = error;
				const eName = error ? error.constructor.name : "";
				if (CONNECTION_ERRORS.includes(eName) && serverIndex < availableServers.length - 1) {
					this.logger.log(`Server ${currentServer} failed, trying next server...`);
					continue;
				}
				// If it's not a connection error or we're at the last server, throw the error
				throw error;
			}
		}

		// If we get here, all servers failed
		throw lastError || new Error("All Ripple servers failed");
	}
}
