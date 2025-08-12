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

/**
 * Common function to validate and prepare basic swap parameters
 */
const prepareSwapParams = async (privateKey: string, fromAddress: string, dataFromCoins: CoinInfo, account: BlockchainLink) => {
	// Testnet validation
	if (dataFromCoins.isTestnet) {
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

	const currentNonce = Number(accountInfo.misc?.nonce || 0);

	return { wallet, currentNonce };
};

/**
 * Swap ERC20 tokens to other ERC20 tokens
 */
export const swapERC20ToERC20 = async (privateKey: string, fromAddress: string, fromToken: CoinInfo, toToken: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string; hash: string }> => {
	try {
		const { wallet, currentNonce } = await prepareSwapParams(privateKey, fromAddress, fromToken, account);

		// Validate that both tokens are ERC20
		if (fromToken.type !== "ERC20" || toToken.type !== "ERC20") {
			throw new Error("Both tokens must be ERC20 for ERC20-to-ERC20 swap");
		}

		// Router and addresses
		const SWAP_ROUTER = "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45"; // SwapRouter02
		const tokenInAddress = fromToken.tokenAddress!;
		const tokenOutAddress = toToken.tokenAddress!;

		// Convert amount to appropriate units
		const decimals = fromToken.decimals || 18;
		const amountInWei = ethers.parseUnits(amount.toString(), decimals);

		// Auto-calculate gas price
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: SWAP_ROUTER,
				value: "0",
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;
		const calculatedGasPrice = ethers.formatUnits(gasPrice, "gwei");
		const gasLimit = 250000; // Gas limit for ERC20 to ERC20 swap

		const amountOutMin = 1n; // Very conservative minimum

		// Use SwapRouter02 for direct token swap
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

		const data = routerInterface.encodeFunctionData("exactInputSingle", [swapParams]);

		// Build the transaction object
		const transaction = {
			to: SWAP_ROUTER,
			value: "0", // No ETH value for ERC20 to ERC20 swap
			data: data,
			nonce: currentNonce,
			gasPrice: ethers.parseUnits(calculatedGasPrice.toString(), "gwei"),
			gasLimit: gasLimit,
			chainId: fromToken.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = ethers.keccak256(hash);

		return { txid, hash };
	} catch (error) {
		throw new Error(`ERC20 to ERC20 swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Swap ETH to ERC20 tokens
 */
export const swapETHToERC20 = async (privateKey: string, fromAddress: string, ethCoinInfo: CoinInfo, toToken: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string; hash: string }> => {
	try {
		const { wallet, currentNonce } = await prepareSwapParams(privateKey, fromAddress, ethCoinInfo, account);

		// Validate swap types
		if (ethCoinInfo.shortcut !== "ETH" || toToken.type !== "ERC20") {
			throw new Error("Invalid swap combination: must be ETH to ERC20");
		}

		// Router and addresses
		const UNIVERSAL_ROUTER = "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD"; // Universal Router
		const WETH_ADDRESS = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // WETH9 mainnet
		const tokenOutAddress = toToken.tokenAddress!;

		// Convert amount to wei
		const amountInWei = ethers.parseEther(amount.toString());

		// Auto-calculate gas price
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: UNIVERSAL_ROUTER,
				value: amountInWei.toString(),
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;
		const calculatedGasPrice = ethers.formatUnits(gasPrice, "gwei");
		const gasLimit = 250000; // Gas limit for ETH to ERC20 swap

		// Apply custom fee rate if provided (treat as slippage percentage)
		const amountOutMin = 1n; // Very conservative minimum

		// Use Universal Router for proper ETH handling
		const universalRouterInterface = new ethers.Interface(["function execute(bytes calldata commands, bytes[] calldata inputs, uint256 deadline) external payable"]);

		// Universal Router commands
		const WRAP_ETH = "0x0b"; // Wrap ETH to WETH
		const V3_SWAP_EXACT_IN = "0x00"; // V3 exact input swap

		// ETH → ERC20: Wrap ETH then swap
		const commands = WRAP_ETH + V3_SWAP_EXACT_IN.slice(2); // Combine commands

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

		const inputs = [wrapInput, swapInput];

		const data = universalRouterInterface.encodeFunctionData("execute", [
			commands,
			inputs,
			Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes deadline
		]);

		// Build the transaction object
		const transaction = {
			to: UNIVERSAL_ROUTER,
			value: amountInWei.toString(), // ETH value for the swap
			data: data,
			nonce: currentNonce,
			gasPrice: ethers.parseUnits(calculatedGasPrice.toString(), "gwei"),
			gasLimit: gasLimit,
			chainId: ethCoinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = ethers.keccak256(hash);

		return { txid, hash };
	} catch (error) {
		throw new Error(`ETH to ERC20 swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Swap ERC20 tokens to ETH
 */
export const swapERC20ToETH = async (privateKey: string, fromAddress: string, fromToken: CoinInfo, ethCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string; hash: string }> => {
	try {
		const { wallet, currentNonce } = await prepareSwapParams(privateKey, fromAddress, fromToken, account);

		// Validate swap types
		if (fromToken.type !== "ERC20" || ethCoinInfo.shortcut !== "ETH") {
			throw new Error("Invalid swap combination: must be ERC20 to ETH");
		}

		// Router and addresses
		const UNIVERSAL_ROUTER = "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD"; // Universal Router
		const WETH_ADDRESS = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // WETH9 mainnet
		const tokenInAddress = fromToken.tokenAddress!;

		// Convert amount to appropriate units
		const decimals = fromToken.decimals || 18;
		const amountInWei = ethers.parseUnits(amount.toString(), decimals);

		// Auto-calculate gas price
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: UNIVERSAL_ROUTER,
				value: "0",
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;
		const calculatedGasPrice = ethers.formatUnits(gasPrice, "gwei");
		const gasLimit = 350000; // Higher gas limit for ERC20 to ETH swap (with unwrapping)

		const amountOutMin = 1n; // Very conservative minimum

		// Use Universal Router for WETH unwrapping
		const universalRouterInterface = new ethers.Interface(["function execute(bytes calldata commands, bytes[] calldata inputs, uint256 deadline) external payable"]);

		// Universal Router commands
		const V3_SWAP_EXACT_IN = "0x00"; // V3 exact input swap
		const UNWRAP_WETH = "0x0c"; // Unwrap WETH to ETH

		// ERC20 → ETH: Swap then unwrap
		const commands = V3_SWAP_EXACT_IN + UNWRAP_WETH.slice(2); // V3 swap + unwrap WETH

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

		const inputs = [swapInput, unwrapInput];

		const data = universalRouterInterface.encodeFunctionData("execute", [
			commands,
			inputs,
			Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes deadline
		]);

		// Build the transaction object
		const transaction = {
			to: UNIVERSAL_ROUTER,
			value: "0", // No ETH value for ERC20 to ETH swap
			data: data,
			nonce: currentNonce,
			gasPrice: ethers.parseUnits(calculatedGasPrice.toString(), "gwei"),
			gasLimit: gasLimit,
			chainId: fromToken.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = ethers.keccak256(hash);

		return { txid, hash };
	} catch (error) {
		throw new Error(`ERC20 to ETH swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Generic swap function that routes to the appropriate specific swap function
 * @deprecated Use specific swap functions for better type safety and clarity
 */
export const swapTransactionEthereum = async (privateKey: string, fromAddress: string, dataFromCoins: CoinInfo, dataToCoins: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string; hash: string }> => {
	try {
		// Route to appropriate specific swap function
		if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
			return await swapETHToERC20(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.shortcut === "ETH") {
			return await swapERC20ToETH(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20") {
			return await swapERC20ToERC20(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
		} else {
			throw new Error(`Unsupported swap combination: ${dataFromCoins.shortcut} to ${dataToCoins.shortcut}`);
		}
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
