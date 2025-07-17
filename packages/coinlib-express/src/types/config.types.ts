export interface CorsOptions {
	origin?: string | string[] | boolean | RegExp | ((origin: string | undefined, callback: (err: Error | null, origin?: boolean) => void) => void);
	methods?: string | string[];
	allowedHeaders?: string | string[];
	exposedHeaders?: string | string[];
	credentials?: boolean;
	maxAge?: number;
	preflightContinue?: boolean;
	optionsSuccessStatus?: number;
}

export interface RateLimitConfig {
	windowMs: number;
	max: number;
}

export interface CryptoPaymentConfig {
	port?: number;
	cors?: CorsOptions;
	logLevel?: "combined" | "common" | "dev" | "short" | "tiny";
	rateLimit?: RateLimitConfig;
	apiKey?: string;
	networks?: {
		bitcoin?: {
			testnet?: boolean;
			blockbookUrl?: string;
		};
		ethereum?: {
			testnet?: boolean;
			rpcUrl?: string;
			chainId?: number;
		};
		ripple?: {
			testnet?: boolean;
			server?: string;
		};
		stellar?: {
			testnet?: boolean;
			horizon?: string;
		};
		tron?: {
			testnet?: boolean;
			fullNode?: string;
			solidityNode?: string;
			eventServer?: string;
		};
		litecoin?: {
			testnet?: boolean;
			blockbookUrl?: string;
		};
		bitcoinCash?: {
			testnet?: boolean;
			blockbookUrl?: string;
		};
		dogecoin?: {
			testnet?: boolean;
			blockbookUrl?: string;
		};
	};
}
