import express, { Application, Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { PaymentRoutes } from "./routes/payment.routes";
import { WalletRoutes } from "./routes/wallet.routes";
import { TransactionRoutes } from "./routes/transaction.routes";
import { BalanceRoutes } from "./routes/balance.routes";
import { errorHandler } from "./middleware/error.middleware";
import { CryptoPaymentConfig } from "./types/config.types";

export class CryptoPaymentServer {
	private app: Application;
	private config: CryptoPaymentConfig;

	constructor(config: CryptoPaymentConfig) {
		this.app = express();
		this.config = config;
		this.setupMiddleware();
		this.setupRoutes();
		this.setupErrorHandling();
	}

	private setupMiddleware(): void {
		// Security middleware
		this.app.use(helmet());
		this.app.use(cors(this.config.cors || {}));

		// Compression
		this.app.use(compression());

		// Logging
		this.app.use(morgan(this.config.logLevel || "combined"));

		// Rate limiting
		const limiter = rateLimit({
			windowMs: this.config.rateLimit?.windowMs || 15 * 60 * 1000, // 15 minutes
			max: this.config.rateLimit?.max || 100, // limit each IP to 100 requests per windowMs
			message: "Too many requests from this IP, please try again later.",
			standardHeaders: true,
			legacyHeaders: false,
		});
		this.app.use("/api/", limiter);

		// Body parsing
		this.app.use(express.json({ limit: "10mb" }));
		this.app.use(express.urlencoded({ extended: true }));
	}

	private setupRoutes(): void {
		// Health check
		this.app.get("/health", (req: Request, res: Response) => {
			res.status(200).json({
				status: "OK",
				timestamp: new Date().toISOString(),
				uptime: process.uptime(),
				environment: process.env.NODE_ENV || "development",
			});
		});

		// API routes
		this.app.use("/api/payments", new PaymentRoutes(this.config).router);
		this.app.use("/api/wallets", new WalletRoutes(this.config).router);
		this.app.use("/api/transactions", new TransactionRoutes(this.config).router);
		this.app.use("/api/balances", new BalanceRoutes(this.config).router);

		// 404 handler
		this.app.use("*", (req: Request, res: Response) => {
			res.status(404).json({
				error: "Not Found",
				message: `Route ${req.originalUrl} not found`,
				timestamp: new Date().toISOString(),
			});
		});
	}

	private setupErrorHandling(): void {
		this.app.use(errorHandler);
	}

	public start(): void {
		const port = this.config.port || 3000;
		this.app.listen(port, () => {
			console.log(`🚀 Crypto Payment Server running on port ${port}`);
			console.log(`📊 Environment: ${process.env.NODE_ENV || "development"}`);
			console.log(`🔗 Health check: http://localhost:${port}/health`);
		});
	}

	public getApp(): Application {
		return this.app;
	}
}

export * from "./types/config.types";
export * from "./types/api.types";
export * from "./routes/payment.routes";
export * from "./routes/wallet.routes";
export * from "./routes/transaction.routes";
export * from "./routes/balance.routes";
export * from "./middleware/error.middleware";
export * from "./middleware/validation.middleware";
