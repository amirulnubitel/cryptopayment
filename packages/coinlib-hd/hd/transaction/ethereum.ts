import { validateEthereumAddress } from "../../hd/address/ethereum";
import type { CoinInfo } from "../../hd/types";
import { TokenInfo } from "../../../coinlib-link-types/common";
import * as ethers from "ethers";
import BlockchainLink from "../../../coinlib-link";

/**
 * Ethereum transaction utilities for local signing without provider
 * Supports Uniswap V3 swaps with the following features:
 *
 * Supported Swap Types:
 * - ERC20 to ERC20: Direct token-to-token swaps
 * - ETH to ERC20: Native ETH to token swaps
 * - ERC20 to ETH: Token to native ETH swaps (with WETH unwrapping)
 *
 * Usage example:
 * 1. For ERC20 swaps: First approve the token with createTokenApprovalTransaction()
 * 2. Then execute the swap: swapTransactionEthereum()
 * 3. For ETH swaps: No approval needed, call swapTransactionEthereum() directly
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

		// Amount is already in wei (base units) from CoinPayments.toBaseUnit()
		let amountInWei = BigInt(amount.toString());

		// Get account info for nonce and balance
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			...(coinInfo.type === "ERC20" && {
				details: "tokenBalances",
			}),
		});

		const tokenData = accountInfo.tokens?.find((t: TokenInfo) => t.symbol?.toLowerCase() === coinInfo.shortcut.toLowerCase());
		const balanceData = coinInfo.type === "ERC20" ? tokenData?.balance : accountInfo.balance;

		// Check account balance
		const currentBalance = BigInt(balanceData || "0");

		// Estimate gas price and limit
		const feeInfo = await account.estimateFee({
			blocks: [1], // Fast confirmation
			specific: {
				from: fromAddress,
				to: toAddress,
				value: amountInWei.toString(),
			},
		});

		// Handle gas price - estimateFee returns feePerUnit in wei, not gwei
		const gasPriceWei = BigInt(feeInfo[0].feePerUnit || "20000000000"); // Default 20 gwei if not available
		const gasLimit = BigInt(feeInfo[0].feeLimit || "21000"); // Default 21000 for simple ETH transfer

		// Calculate total transaction cost
		const gasCost = gasPriceWei * gasLimit;
		let totalCost = amountInWei + gasCost;

		// Check if balance is sufficient, or adjust amount if it's "max"
		if (currentBalance < totalCost) {
			// If amount string is "max" or if we want to send maximum possible
			if (amount.toString().toLowerCase() === "max" || amount.toString().toLowerCase() === "all") {
				// Calculate maximum sendable amount (balance minus gas cost)
				const maxSendable = currentBalance - gasCost;
				if (maxSendable <= 0n) {
					throw new Error(`Insufficient funds even for gas fees. ` + `Gas cost: ${ethers.formatEther(gasCost)} ETH, ` + `Available: ${ethers.formatEther(currentBalance)} ETH`);
				}
				// Update the amount to maximum sendable
				amountInWei = maxSendable;
				totalCost = amountInWei + gasCost;
			} else {
				const shortfall = totalCost - currentBalance;
				throw new Error(
					`Insufficient funds for gas * price + value. ` + `Required: ${ethers.formatEther(totalCost)} ETH, ` + `Available: ${ethers.formatEther(currentBalance)} ETH, ` + `Shortfall: ${ethers.formatEther(shortfall)} ETH. ` + `Tip: Use "max" as amount to send maximum available balance.`
				);
			}
		}

		// Build the transaction object
		const transaction = {
			to: toAddress,
			value: amountInWei,
			gasLimit: gasLimit.toString(),
			gasPrice: gasPriceWei.toString(), // Use wei directly, not gwei conversion
			nonce: Number(accountInfo.misc?.nonce || 0),
			chainId: coinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);

		// Calculate transaction hash
		const txid = ethers.keccak256(hash);

		return {
			txid,
			hash,
		};
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const createTokenApprovalTransaction = async (dataFromCoins: CoinInfo, privateKey: string, fromAddress: string, tokenAddress: string | undefined, amount: number | string, nonce: number, gasPrice: number | string, gasLimit?: number | string): Promise<{ txid: string; hash: string }> => {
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

		// Uniswap V4 Position Manager address (when available) or Universal Router for now
		// Note: V4 is still in development, using Universal Router for better compatibility
		const UNISWAP_ROUTER = "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD"; // Universal Router

		// Encode the approve function call
		const data = erc20Interface.encodeFunctionData("approve", [UNISWAP_ROUTER, amountInWei]);

		// Use higher gas limit for token approvals if not provided
		const finalGasLimit = gasLimit || "100000";

		// Build the transaction object
		const transaction = {
			to: tokenAddress,
			value: "0", // No ETH value for token approval
			data: data,
			gasLimit: finalGasLimit.toString(),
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
		// Testnet validation
		if (dataFromCoins.isTestnet || dataToCoins.isTestnet) {
			throw new Error("Token swap is not supported on testnet");
		}

		// Validate Ethereum address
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

		// Get current account info for nonce
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		// Uniswap V4 preparation - using appropriate routers for different operations
		// V4 will use PoolManager + Position Manager when available
		const SWAP_ROUTER = "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45"; // SwapRouter02 (for basic swaps)
		const UNIVERSAL_ROUTER = "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD"; // Universal Router (for ETH handling)
		const WETH_ADDRESS = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // WETH9 mainnet

		// Determine swap configuration and router
		let tokenInAddress: string;
		let tokenOutAddress: string;
		let swapValue = "0";
		let useUniversalRouter = false;
		let routerAddress = SWAP_ROUTER; // Default to SwapRouter02

		// Convert amount to appropriate units
		let amountInWei: bigint;
		if (dataFromCoins.shortcut === "ETH") {
			amountInWei = ethers.parseEther(amount.toString());
		} else {
			// For ERC20 tokens, use specified decimals
			const decimals = dataFromCoins.decimals || 18;
			amountInWei = ethers.parseUnits(amount.toString(), decimals);
		}

		// Configure swap parameters based on token types
		if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
			// ETH → ERC20: Use Universal Router for proper ETH handling
			tokenInAddress = WETH_ADDRESS;
			tokenOutAddress = dataToCoins.tokenAddress!;
			swapValue = amountInWei.toString();
			useUniversalRouter = true;
			routerAddress = UNIVERSAL_ROUTER;
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.shortcut === "ETH") {
			// ERC20 → ETH: Use Universal Router for WETH unwrapping
			tokenInAddress = dataFromCoins.tokenAddress!;
			tokenOutAddress = WETH_ADDRESS;
			swapValue = "0";
			useUniversalRouter = true;
			routerAddress = UNIVERSAL_ROUTER;
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20") {
			// ERC20 → ERC20: Use SwapRouter02 for direct token swap
			tokenInAddress = dataFromCoins.tokenAddress!;
			tokenOutAddress = dataToCoins.tokenAddress!;
			swapValue = "0";
			useUniversalRouter = false;
			routerAddress = SWAP_ROUTER;
		} else {
			throw new Error(`Unsupported swap combination: ${dataFromCoins.shortcut} to ${dataToCoins.shortcut}`);
		}

		// Auto-calculate gas price
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: routerAddress,
				value: swapValue,
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;
		const calculatedGasPrice = ethers.formatUnits(gasPrice, "gwei");

		// Set appropriate gas limits for different swap types
		let gasLimit: number;
		if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
			gasLimit = 250000; // ETH to ERC20 swap - increased for SwapRouter02
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.shortcut === "ETH") {
			gasLimit = 350000; // ERC20 to ETH swap (with unwrapping)
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20") {
			gasLimit = 250000; // ERC20 to ERC20 swap
		} else {
			gasLimit = 250000; // Default fallback
		}

		// Apply custom fee rate if provided (treat as slippage percentage)
		let slippagePercent: number;
		if (feeRate) {
			slippagePercent = parseFloat(feeRate.toString());
		} else {
			// Use higher default slippage for ETH/token swaps due to volatility
			if (dataFromCoins.shortcut === "ETH" || dataToCoins.shortcut === "ETH") {
				slippagePercent = 2.0; // 2% for ETH swaps
			} else {
				slippagePercent = 1.0; // 1% for token-to-token swaps
			}
		}

		// For minimum amount out, we need to estimate the output amount first
		// Since we don't have a price oracle, we'll use a conservative approach
		// by setting amountOutMin to a very small amount to allow the swap to proceed
		// In production, you should use a price oracle or quoter contract

		let amountOutMin: bigint;
		if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
			// ETH to ERC20: Very conservative minimum (almost no slippage protection)
			// This is because we don't know the exact exchange rate
			amountOutMin = 1n; // Minimum 1 unit of the output token
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.shortcut === "ETH") {
			// ERC20 to ETH: Very conservative minimum
			amountOutMin = 1n; // Minimum 1 wei
		} else {
			// ERC20 to ERC20: Very conservative minimum
			amountOutMin = 1n; // Minimum 1 unit of the output token
		}

		const currentNonce = Number(accountInfo.misc?.nonce || 0);

		let data: string;

		if (useUniversalRouter) {
			// Use Universal Router for ETH swaps (proper ETH/WETH handling)
			const universalRouterInterface = new ethers.Interface(["function execute(bytes calldata commands, bytes[] calldata inputs, uint256 deadline) external payable"]);

			// Universal Router commands
			const WRAP_ETH = "0x0b"; // Wrap ETH to WETH
			const V3_SWAP_EXACT_IN = "0x00"; // V3 exact input swap

			let commands: string;
			let inputs: string[];

			if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
				// ETH → ERC20: Wrap ETH then swap
				commands = WRAP_ETH + V3_SWAP_EXACT_IN.slice(2); // Combine commands

				// Wrap ETH input (recipient is Universal Router, amount is msg.value)
				const wrapInput = ethers.AbiCoder.defaultAbiCoder().encode(
					["address", "uint256"],
					["0x0000000000000000000000000000000000000002", amountInWei] // ADDRESS_THIS = 0x02
				);

				// V3 swap input
				const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
					["address", "uint256", "uint256", "bytes", "bool"],
					[
						fromAddress, // recipient
						amountInWei, // amountIn
						amountOutMin, // amountOutMin
						ethers.solidityPacked(["address", "uint24", "address"], [WETH_ADDRESS, 3000, tokenOutAddress]), // path
						false, // payerIsUser (false because WETH is already in the router)
					]
				);

				inputs = [wrapInput, swapInput];
			} else {
				// ERC20 → ETH: Swap then unwrap
				commands = V3_SWAP_EXACT_IN + "0c"; // V3 swap + unwrap WETH

				// V3 swap input (swap to WETH)
				const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
					["address", "uint256", "uint256", "bytes", "bool"],
					[
						"0x0000000000000000000000000000000000000002", // recipient = ADDRESS_THIS (router holds WETH)
						amountInWei, // amountIn
						amountOutMin, // amountOutMin
						ethers.solidityPacked(["address", "uint24", "address"], [tokenInAddress, 3000, WETH_ADDRESS]), // path
						true, // payerIsUser (user pays the ERC20)
					]
				);

				// Unwrap WETH input
				const unwrapInput = ethers.AbiCoder.defaultAbiCoder().encode(
					["address", "uint256"],
					[fromAddress, amountOutMin] // recipient, minimum amount
				);

				inputs = [swapInput, unwrapInput];
			}

			data = universalRouterInterface.encodeFunctionData("execute", [
				commands,
				inputs,
				Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes deadline
			]);
		} else {
			// Use SwapRouter02 for ETH to ERC20 and ERC20 to ERC20 swaps
			const routerInterface = new ethers.Interface(["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) external payable returns (uint256 amountOut)"]);

			const swapParams = {
				tokenIn: tokenInAddress,
				tokenOut: tokenOutAddress,
				fee: 3000, // 0.3% fee tier
				recipient: fromAddress,
				deadline: Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes deadline
				amountIn: amountInWei,
				amountOutMinimum: amountOutMin,
				sqrtPriceLimitX96: 0,
			};

			data = routerInterface.encodeFunctionData("exactInputSingle", [swapParams]);
		}

		// Build the transaction object
		const transaction = {
			to: routerAddress,
			value: swapValue, // ETH value for ETH swaps, "0" for ERC20 swaps
			data: data,
			nonce: currentNonce,
			gasPrice: ethers.parseUnits(calculatedGasPrice.toString(), "gwei"),
			gasLimit: gasLimit,
			chainId: dataFromCoins.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = ethers.keccak256(hash);

		return { txid, hash };
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
