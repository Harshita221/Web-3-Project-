export type ChainId = number;
export type Address = `0x${string}`;
export type Hex = `0x${string}`;

export type StandardizedSwap = {
	chainId: ChainId;
	protocol: 'uniswap_v2' | 'pancakeswap_v2';
	poolAddress: Address;
	transactionHash: Hex;
	logIndex: number;
	blockNumber: number;
	blockTimestamp: string;
	sender: Address | null;
	recipient: Address | null;
	tokenIn: Address;
	tokenOut: Address;
	amountIn: string;
	amountOut: string;
	amount0: string;
	amount1: string;
	traceId: string;
};

export type StandardizedLiquidityEvent = {
	chainId: ChainId;
	protocol: 'uniswap_v2' | 'pancakeswap_v2';
	poolAddress: Address;
	transactionHash: Hex;
	logIndex: number;
	blockNumber: number;
	blockTimestamp: string;
	action: 'mint' | 'burn' | 'sync';
	token0: Address;
	token1: Address;
	amount0: string;
	amount1: string;
	liquidity?: string;
	traceId: string;
};

export type StandardizedEvent =
	| { kind: 'swap'; data: StandardizedSwap }
	| { kind: 'liquidity'; data: StandardizedLiquidityEvent };
