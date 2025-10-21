import { ethers } from 'ethers';
import { config } from './config.js';
import { logger } from './utils/logger.js';
import { ensureDatabase, ensureSchema, insertEvents } from './ingest/clickhouse.js';
import { startUniswapV2Adapter } from './adapters/uniswapV2.js';
import { startPancakeV2Adapter } from './adapters/pancakeV2.js';

async function main() {
	await ensureDatabase();
	await ensureSchema();

	const ethProvider = new ethers.JsonRpcProvider(config.ethRpcUrl);
	const bscProvider = new ethers.JsonRpcProvider(config.bscRpcUrl);

	startUniswapV2Adapter(ethProvider, 1, insertEvents);
	logger.info('Uniswap V2 adapter started');

	startPancakeV2Adapter(bscProvider, 56, insertEvents);
	logger.info('PancakeSwap V2 adapter started');
}

main().catch((e) => {
	logger.error('Fatal error', e);
	process.exit(1);
});
