import { validateEthereumAddress } from "../../hd/address/ethereum";
import type { CoinInfo } from "../../hd/types";
import * as ethers from "ethers";
import BlockchainLink from "../../../coinlib-link";

/**
 * Ethereum transaction utilities for local signing without provider
 *
 * Usage example:
 * 1. First approve the token: createTokenApprovalTransaction()
 * 2. Then execute the swap: swapTransactionEthereum()
 *
 * Note: You need to broadcast the signed transactions to the network separately
 */

export const signTransactionEthereum = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate Ethereum addresses
		const fromValidation = validateEthereumAddress(fromAddress, coinInfo);
		const toValidation = validateEthereumAddress(toAddress, coinInfo);

		if (!fromValidation.isValid) {
			throw new Error("Invalid from address");
		}
		if (!toValidation.isValid) {
			throw new Error("Invalid to address");
		}

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		// Auto-calculate nonce if not provided
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		// Auto-calculate gas price if not provided
		const feeInfo = await account.estimateFee({
			blocks: [1], // Fast confirmation
			specific: {
				from: fromAddress,
				to: toAddress,
				value: amount.toString() || "0",
			},
		});
		const gasPrice = feeInfo[0].feePerUnit;
		const gasLimit = feeInfo[0].feeLimit || "50000";

		// Convert amount to wei
		const amountInWei = ethers.parseEther(amount.toString());

		// Build the transaction object
		const transaction = {
			to: toAddress,
			value: amountInWei,
			gasLimit: gasLimit.toString(),
			gasPrice: ethers.parseUnits(gasPrice.toString(), "gwei"),
			nonce: Number(accountInfo.misc?.nonce || 0),
			chainId: coinInfo.chainId,
		};

		// Sign the transaction locally
		const txid = await wallet.signTransaction(transaction);

		// Calculate transaction hash
		const hash = ethers.keccak256(txid);

		return {
			txid,
			hash,
		};
	} catch (error) {
		throw new Error(`Failed to sign transaction: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const createTokenApprovalTransaction = async (dataFromCoins: CoinInfo, privateKey: string, fromAddress: string, tokenAddress: string | undefined, amount: number | string, nonce: number, gasPrice: number | string, gasLimit: number | string): Promise<{ txid: string; hash: string }> => {
	try {
		if (dataFromCoins.isTestnet) {
			throw new Error("Token swap approval is not supported on testnet");
		}
		// Validate Ethereum address
		const addressValidation = validateEthereumAddress(fromAddress, dataFromCoins);
		if (!addressValidation.isValid) {
			throw new Error("Invalid from address");
		}

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		// Convert amount to wei (assuming 18 decimals, adjust as needed)
		const amountInWei = ethers.parseUnits(amount.toString(), 18);

		// Create the ERC-20 interface for approve function
		const erc20Interface = new ethers.Interface(["function approve(address spender, uint256 amount) external returns (bool)"]);

		// Uniswap V3 SwapRouter contract address
		const swapRouterAddress = "0xE592427A0AEce92De3Edee1F18E0157C05861564";

		// Encode the approve function call
		const data = erc20Interface.encodeFunctionData("approve", [swapRouterAddress, amountInWei]);

		// Build the transaction object
		const transaction = {
			to: tokenAddress,
			value: "0", // No ETH value for token approval
			data: data,
			gasLimit: gasLimit.toString(),
			gasPrice: ethers.parseUnits(gasPrice.toString(), "gwei"),
			nonce: nonce,
			chainId: dataFromCoins.chainId,
		};

		// Sign the transaction locally
		const txid = await wallet.signTransaction(transaction);

		// Calculate transaction hash
		const hash = ethers.keccak256(txid);

		return {
			txid,
			hash,
		};
	} catch (error) {
		throw new Error(`Failed to create approval transaction: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const swapTransactionEthereum = async (privateKey: string, fromAddress: string, dataFromCoins: CoinInfo, dataToCoins: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string; hash: string }> => {
	try {
		if (dataFromCoins.isTestnet && dataToCoins.isTestnet) {
			throw new Error("Token swap is not supported on testnet");
		}

		// Auto-calculate nonce if not provided
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		// Auto-calculate gas price if not provided
		const feeInfo = await account.estimateFee({
			blocks: [1], // Fast confirmation
			specific: {
				from: fromAddress,
				to: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
				value: amount.toString() || "0",
				// data: data,
			},
		});
		const gasPrice = feeInfo[0].feePerUnit;
		const gasLimit = feeInfo[0].feeLimit || "300000";

		let tokenInAddress: string | undefined = undefined;
		let tokenOutAddress: string | undefined = undefined;

		// Convert from wei to gwei
		const calculatedGasPrice = ethers.formatUnits(gasPrice, "gwei");

		if (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20") {
			tokenInAddress = dataFromCoins.tokenAddress;
			tokenOutAddress = dataToCoins.tokenAddress;
			await createTokenApprovalTransaction(dataFromCoins, privateKey, fromAddress, tokenInAddress, amount, Number(accountInfo.misc?.nonce || 0), calculatedGasPrice, gasLimit);
		} else if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
			tokenInAddress = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // WETH address
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.shortcut === "ETH") {
			tokenOutAddress = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // WETH address
		}

		// Validate Ethereum from address
		const fromAddressValidation = validateEthereumAddress(fromAddress, dataFromCoins);
		if (!fromAddressValidation.isValid) {
			throw new Error("Invalid from address");
		}

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		// Uniswap V3 SwapRouter contract address
		const SWAP_ROUTER_ADDRESS = "0xE592427A0AEce92De3Edee1F18E0157C05861564";

		// Convert amount to wei (assuming 18 decimals for tokens, adjust as needed)
		const amountInWei = ethers.parseUnits(amount.toString(), 18);

		// Apply slippage to calculate minimum amount out
		// For a more accurate implementation, you would need to get a quote first
		// This is a simplified version that assumes a 1:1 ratio with slippage
		const slippagePercent = 0.5;
		const amountOutMin = (amountInWei * BigInt(Math.floor((100 - slippagePercent) * 100))) / 10000n;

		// Build exactInputSingle parameters
		const params = {
			tokenIn: tokenInAddress,
			tokenOut: tokenOutAddress,
			fee: feeRate ? feeRate : calculateTxFee(gasLimit, calculatedGasPrice),
			recipient: fromAddress,
			deadline: Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes from now
			amountIn: amountInWei,
			amountOutMinimum: amountOutMin,
			sqrtPriceLimitX96: 0,
		};

		// Encode the function call data for exactInputSingle
		const swapRouterInterface = new ethers.Interface(["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) external payable returns (uint256 amountOut)"]);

		const data = swapRouterInterface.encodeFunctionData("exactInputSingle", [params]);

		// Build the transaction object
		const transaction = {
			to: SWAP_ROUTER_ADDRESS,
			value: "0", // No ETH value for ERC-20 token swaps
			data: data,
			nonce: Number(accountInfo.misc?.nonce || 0),
			gasPrice: ethers.parseUnits(calculatedGasPrice.toString(), "gwei"),
			gasLimit: gasLimit.toString(),
			chainId: dataFromCoins.chainId,
		};

		// Sign the transaction locally
		const txid = await wallet.signTransaction(transaction);

		// Calculate transaction hash
		const hash = ethers.keccak256(txid);

		return {
			txid,
			hash,
		};
	} catch (error) {
		throw new Error(`Failed to create swap transaction: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const calculateTxFee = (gasUsed: number | string, gasPriceGwei: number | string) => {
	const gasPriceWei = ethers.parseUnits(gasPriceGwei.toString(), "gwei");
	const feeWei = gasPriceWei * BigInt(gasUsed);
	const feeEth = ethers.formatEther(feeWei);
	return feeEth;
};
