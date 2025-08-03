import { isMatchingError, isString, Logger } from "../ts-common/index.js";
import { BlockbookEthereum, NormalizedTxEthereum } from "../coinlib-client/index.js";
import promiseRetry from "promise-retry";
import { buffToHex, hexToBuff, numericToHex, strip0x, prepend0x } from "../coinlib-common/index.js";
import { RLP } from "@ethereumjs/rlp";
import { keccak256 } from "ethereum-cryptography/keccak";

import { EthereumBlockbookConnectedConfig } from "./types.js";
import { ETHEREUM_ADDRESS_REGEX, TOKEN_PROXY_DATA, WELL_FORMED_HEX_REGEX } from "./constants.js";

export { buffToHex, hexToBuff, numericToHex, strip0x, prepend0x };

const RETRYABLE_ERRORS = ["request failed or timed out", "EAI_AGAIN"];
const MAX_RETRIES = 3;

export function retryIfDisconnected<T>(fn: () => Promise<T>, api: BlockbookEthereum, logger: Logger, additionalRetryableErrors: string[] = []): Promise<T> {
	return promiseRetry(
		(retry, attempt) => {
			return fn().catch(async (e) => {
				const errorMessage = e.message || e.toString();
				const allRetryableErrors = [...RETRYABLE_ERRORS, ...additionalRetryableErrors];

				if (isMatchingError(e, allRetryableErrors)) {
					const remainingRetries = MAX_RETRIES - attempt + 1;
					logger.log(`Retryable error during blockbook server call (attempt ${attempt}/${MAX_RETRIES + 1}), retrying ${remainingRetries} more times`, errorMessage);

					// For WebSocket-specific errors, try to reconnect
					if (isWebSocketError(errorMessage)) {
						try {
							logger.debug("WebSocket error detected, attempting reconnection...");
							await api.disconnect();
							await new Promise((resolve) => setTimeout(resolve, 1000)); // Brief delay
							await api.connect();

							// Additional stabilization delay for WebSocket reconnection
							await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
						} catch (reconnectError) {
							const errorMsg = reconnectError instanceof Error ? reconnectError.message : String(reconnectError);
							logger.warn(`Reconnection attempt failed: ${errorMsg}`);
							// Continue with retry even if reconnection fails
						}
					}

					retry(e);
				}
				throw e;
			});
		},
		{
			retries: MAX_RETRIES,
			minTimeout: 2000, // Start with 2s delay
			maxTimeout: 10000, // Max 10s delay
			factor: 2, // Exponential backoff
		}
	);
}

/**
 * Checks if an error is related to WebSocket connectivity issues
 */
function isWebSocketError(errorMessage: string): boolean {
	const lowerError = errorMessage.toLowerCase();
	return lowerError.includes("websocket") || lowerError.includes("socket") || (lowerError.includes("connection") && (lowerError.includes("closed") || lowerError.includes("terminated")));
}

export function resolveServer(
	{ server, requestTimeoutMs, api }: EthereumBlockbookConnectedConfig,
	logger: Logger
): {
	api: BlockbookEthereum | null;
	server: string[] | null;
} {
	if (api) {
		return {
			api: api,
			server: api.nodes,
		};
	}

	if (isString(server)) {
		return {
			api: new BlockbookEthereum({
				nodes: [server],
				logger,
				requestTimeoutMs: requestTimeoutMs,
			}),
			server: [server],
		};
	}

	if (server instanceof BlockbookEthereum) {
		return {
			api: server,
			server: server.nodes,
		};
	}

	if (Array.isArray(server)) {
		return {
			api: new BlockbookEthereum({
				nodes: server,
				logger,
				requestTimeoutMs: requestTimeoutMs,
			}),
			server,
		};
	}

	// null server arg -> offline mode
	return {
		api: null,
		server: null,
	};
}

export function getBlockBookTxFromAndToAddress(tx: NormalizedTxEthereum) {
	if (tx.vin.length !== 1 || tx.vout.length !== 1) {
		// throw new Error('transaction has less or more than one input or output')
	}

	const inputAddresses = tx.vin[0].addresses;
	const outputAddresses = tx.vout[0].addresses;

	if (!inputAddresses) {
		// throw new Error(`txId = ${tx.txid} is missing input address`)
	}

	const fromAddress = inputAddresses[0];

	let toAddress: string;
	let contractAddress: string | undefined;
	if (outputAddresses) {
		toAddress = outputAddresses[0];
	} else {
		// for contract deploys, the outputAddress is null
		toAddress = deriveCreate1Address(fromAddress, tx.ethereumSpecific.nonce);
		contractAddress = toAddress;
	}

	return {
		toAddress,
		fromAddress,
		contractAddress,
	};
}

export function assertWellFormedHex(x: string): string {
	if (!WELL_FORMED_HEX_REGEX.test(x)) {
		// throw new Error(`Invalid or poorly formed hex value: ${x}`)
	}
	return x;
}

/** Hashes the hex string using keccak256 and returns the hash as a hex string */
export function sha3(valueHex: string | Buffer): string {
	if (isString(valueHex)) {
		assertWellFormedHex(valueHex);
		return buffToHex(Buffer.from(keccak256(hexToBuff(valueHex))));
	}
	return buffToHex(Buffer.from(keccak256(valueHex)));
}

/**
 * Deterministically computes the address any smart contract will receive when deployed using create2.
 * Requires the address of the smart contract that performs the create2 method call, a hashed salt,
 * and the contract data being deployed.
 */
export function deriveCreate2Address(creatorAddress: string, salt: string, contractData: string): string {
	const address = strip0x(assertWellFormedHex(creatorAddress));
	const proxy = strip0x(sha3(contractData));
	salt = strip0x(assertWellFormedHex(salt));
	while (salt.length < 64) {
		salt = `0${salt}`;
	}

	return prepend0x(sha3(`0xff${address}${salt}${proxy}`).slice(-40));
}

/**
 * Deterministically computes the address a proxy deposit contract will receive when deployed using create2.
 * Requires the address of the smart contract that performs the create2 method call and a salt.
 */
export function deriveProxyCreate2Address(creatorAddress: string, salt: string): string {
	const contractData = TOKEN_PROXY_DATA.replace(/<address to proxy>/g, strip0x(creatorAddress));
	return deriveCreate2Address(creatorAddress, salt, contractData);
}

/**
 * Deterministically computes the address any smart contract will receive when deployed using create1.
 * Requires the address of the sender and nonce of the deployment transaction.
 */
export function deriveCreate1Address(senderAddress: string, nonce: number): string {
	if (!ETHEREUM_ADDRESS_REGEX.test(senderAddress)) {
		// throw new Error(`Invalid ethereum senderAddress provided to deriveCreate1Address: ${senderAddress}`)
	}
	if (nonce < 0 || nonce >= Number.MAX_SAFE_INTEGER) {
		// throw new Error(`Invalid nonce provided to deriveCreate1Address: ${nonce}`)
	}
	return prepend0x(sha3(Buffer.from(RLP.encode([senderAddress.toLowerCase(), nonce]))).slice(-40));
}
