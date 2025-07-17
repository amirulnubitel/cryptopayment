import { Request, Response, NextFunction } from "express";
import { body, param, query, validationResult } from "express-validator";
import { ApiResponse, ValidationError } from "../types/api.types";

export const validateRequest = (req: Request, res: Response, next: NextFunction): void => {
	const errors = validationResult(req);

	if (!errors.isEmpty()) {
		const validationErrors: ValidationError[] = errors.array().map((error: any) => ({
			field: error.path || error.param,
			message: error.msg,
			value: error.value,
		}));

		const response: ApiResponse = {
			success: false,
			error: "Validation failed",
			data: { validationErrors },
			timestamp: new Date().toISOString(),
		};

		res.status(400).json(response);
		return;
	}

	next();
};

// Wallet validation rules
export const createWalletValidation = [
	body("coinSymbol").notEmpty().withMessage("Coin symbol is required").isIn(["BTC", "ETH", "XRP", "XLM", "TRX", "LTC", "BCH", "DOGE"]).withMessage("Invalid coin symbol"),
	body("addressType").optional().isString().withMessage("Address type must be a string"),
	body("seed").optional().isString().withMessage("Seed must be a string"),
	body("passphrase").optional().isString().withMessage("Passphrase must be a string"),
];

// Payment validation rules
export const sendPaymentValidation = [
	body("fromAddress").notEmpty().withMessage("From address is required").isString().withMessage("From address must be a string"),
	body("toAddress").notEmpty().withMessage("To address is required").isString().withMessage("To address must be a string"),
	body("amount")
		.notEmpty()
		.withMessage("Amount is required")
		.isNumeric()
		.withMessage("Amount must be a number")
		.custom((value: string) => {
			if (parseFloat(value) <= 0) {
				throw new Error("Amount must be greater than 0");
			}
			return true;
		}),
	body("coinSymbol").notEmpty().withMessage("Coin symbol is required").isIn(["BTC", "ETH", "XRP", "XLM", "TRX", "LTC", "BCH", "DOGE"]).withMessage("Invalid coin symbol"),
	body("privateKey").optional().isString().withMessage("Private key must be a string"),
	body("fee").optional().isNumeric().withMessage("Fee must be a number"),
	body("memo").optional().isString().withMessage("Memo must be a string"),
];

// Balance validation rules
export const getBalanceValidation = [
	param("address").notEmpty().withMessage("Address is required").isString().withMessage("Address must be a string"),
	param("coinSymbol").notEmpty().withMessage("Coin symbol is required").isIn(["BTC", "ETH", "XRP", "XLM", "TRX", "LTC", "BCH", "DOGE"]).withMessage("Invalid coin symbol"),
];

// Transaction history validation rules
export const getTransactionHistoryValidation = [
	param("address").notEmpty().withMessage("Address is required").isString().withMessage("Address must be a string"),
	param("coinSymbol").notEmpty().withMessage("Coin symbol is required").isIn(["BTC", "ETH", "XRP", "XLM", "TRX", "LTC", "BCH", "DOGE"]).withMessage("Invalid coin symbol"),
	query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
	query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1 and 100"),
	query("sortBy").optional().isString().withMessage("Sort by must be a string"),
	query("sortOrder").optional().isIn(["asc", "desc"]).withMessage("Sort order must be asc or desc"),
	query("startDate").optional().isISO8601().withMessage("Start date must be a valid ISO 8601 date"),
	query("endDate").optional().isISO8601().withMessage("End date must be a valid ISO 8601 date"),
];

// Transaction details validation rules
export const getTransactionValidation = [
	param("txId").notEmpty().withMessage("Transaction ID is required").isString().withMessage("Transaction ID must be a string"),
	param("coinSymbol").notEmpty().withMessage("Coin symbol is required").isIn(["BTC", "ETH", "XRP", "XLM", "TRX", "LTC", "BCH", "DOGE"]).withMessage("Invalid coin symbol"),
];
