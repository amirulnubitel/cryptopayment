// Error handling for blockchain client

export class CustomError extends Error {
	code: string;

	constructor(code: string, message?: string) {
		super(message || code);
		this.name = "CustomError";
		this.code = code;

		// Ensure proper prototype chain for instanceof checks
		Object.setPrototypeOf(this, CustomError.prototype);
	}
}

// Common error codes
export const ERROR_CODES = {
	WORKER_NOT_FOUND: "worker_not_found",
	WORKER_INVALID: "worker_invalid",
	WORKER_TIMEOUT: "worker_timeout",
	WORKER_RUNTIME: "worker_runtime",
	WORKER_UNKNOWN_REQUEST: "worker_unknown_request",
	CONNECTION_FAILED: "connection_failed",
	REQUEST_TIMEOUT: "request_timeout",
	INVALID_PARAM: "invalid_param",
	BACKEND_ERROR: "backend_error",
	NETWORK_ERROR: "network_error",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
