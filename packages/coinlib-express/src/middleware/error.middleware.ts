import { Request, Response, NextFunction } from "express";
import { ApiResponse } from "../types/api.types";

export class AppError extends Error {
	public statusCode: number;
	public isOperational: boolean;

	constructor(message: string, statusCode: number = 500) {
		super(message);
		this.statusCode = statusCode;
		this.isOperational = true;

		Error.captureStackTrace(this, this.constructor);
	}
}

export const errorHandler = (error: Error, req: Request, res: Response, next: NextFunction): void => {
	let statusCode = 500;
	let message = "Internal Server Error";

	if (error instanceof AppError) {
		statusCode = error.statusCode;
		message = error.message;
	} else if (error.name === "ValidationError") {
		statusCode = 400;
		message = error.message;
	} else if (error.name === "CastError") {
		statusCode = 400;
		message = "Invalid data format";
	}

	// Log error for debugging
	console.error("Error:", {
		message: error.message,
		stack: error.stack,
		url: req.url,
		method: req.method,
		timestamp: new Date().toISOString(),
	});

	const response: ApiResponse = {
		success: false,
		error: message,
		timestamp: new Date().toISOString(),
	};

	res.status(statusCode).json(response);
};

export const asyncHandler = (fn: Function) => {
	return (req: Request, res: Response, next: NextFunction) => {
		Promise.resolve(fn(req, res, next)).catch(next);
	};
};
