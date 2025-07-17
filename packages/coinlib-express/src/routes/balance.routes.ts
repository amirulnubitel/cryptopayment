import { Router, Request, Response } from "express";
import { CryptoPaymentConfig } from "../types/config.types";
import { ApiResponse, BalanceResponse } from "../types/api.types";
import { getBalanceValidation, validateRequest } from "../middleware/validation.middleware";
import { asyncHandler, AppError } from "../middleware/error.middleware";

export class BalanceRoutes {
	public router: Router;
	private config: CryptoPaymentConfig;

	constructor(config: CryptoPaymentConfig) {
		this.router = Router();
		this.config = config;
		this.setupRoutes();
	}

	private setupRoutes(): void {
		// Get balance for address
		this.router.get("/:coinSymbol/:address", getBalanceValidation, validateRequest, asyncHandler(this.getBalance.bind(this)));

		// Get balances for multiple addresses
		this.router.post("/batch", asyncHandler(this.getBatchBalances.bind(this)));
	}

	private async getBalance(req: Request, res: Response): Promise<void> {
		try {
			const { address, coinSymbol } = req.params;

			// This would integrate with your actual coinlib balance monitoring
			const balanceResponse: BalanceResponse = {
				confirmedBalance: "1.50000000",
				unconfirmedBalance: "0.10000000",
				totalBalance: "1.60000000",
				address,
				coinSymbol: coinSymbol.toUpperCase(),
			};

			// In production, you'd use the actual coinlib balance monitoring here
			// Example for Bitcoin:
			// const factory = new BitcoinPaymentsFactory();
			// const payments = await factory.forOptions({ address });
			// const balance = await payments.getBalance();

			const response: ApiResponse<BalanceResponse> = {
				success: true,
				data: balanceResponse,
				timestamp: new Date().toISOString(),
			};

			res.status(200).json(response);
		} catch (error) {
			throw new AppError(`Failed to get balance: ${error instanceof Error ? error.message : "Unknown error"}`, 500);
		}
	}

	private async getBatchBalances(req: Request, res: Response): Promise<void> {
		try {
			const { addresses } = req.body;

			if (!addresses || !Array.isArray(addresses)) {
				throw new AppError("Addresses array is required", 400);
			}

			if (addresses.length > 50) {
				throw new AppError("Maximum 50 addresses allowed per batch request", 400);
			}

			// This would integrate with your actual coinlib batch balance monitoring
			const balances = addresses.map((addr: any) => ({
				confirmedBalance: "1.50000000",
				unconfirmedBalance: "0.10000000",
				totalBalance: "1.60000000",
				address: addr.address,
				coinSymbol: addr.coinSymbol?.toUpperCase() || "BTC",
			}));

			const response: ApiResponse<BalanceResponse[]> = {
				success: true,
				data: balances,
				message: `Retrieved balances for ${balances.length} addresses`,
				timestamp: new Date().toISOString(),
			};

			res.status(200).json(response);
		} catch (error) {
			throw new AppError(`Failed to get batch balances: ${error instanceof Error ? error.message : "Unknown error"}`, 500);
		}
	}
}
