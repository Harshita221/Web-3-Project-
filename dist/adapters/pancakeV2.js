import { ethers } from 'ethers';
import { BlockPoller, PairCache, getLogsSafe } from './common.js';
import { logger } from '../utils/logger.js';
const PANCAKE_V2_FACTORY = '0xCA143Ce32Fe78f1f7019d7d551a6402fC5350c73';
const PAIR_CREATED_TOPIC = ethers.id('PairCreated(address,address,address,uint256)');
const SWAP_TOPIC = ethers.id('Swap(address,uint256,uint256,uint256,uint256,address)');
const MINT_TOPIC = ethers.id('Mint(address,uint256,uint256)');
const BURN_TOPIC = ethers.id('Burn(address,uint256,uint256,address)');
const SYNC_TOPIC = ethers.id('Sync(uint112,uint112)');
const SEED_PAIRS = [
    '0x0eD7e52944161450477ee417DE9Cd3a859b14fD0',
    '0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE'
];
const SWAP_IFACE = new ethers.Interface([
    'event Swap(address indexed sender, uint256 amount0In, uint256 amount1In, uint256 amount0Out, uint256 amount1Out, address indexed to)'
]);
const MINT_IFACE = new ethers.Interface(['event Mint(address sender, uint256 amount0, uint256 amount1)']);
const BURN_IFACE = new ethers.Interface(['event Burn(address sender, uint256 amount0, uint256 amount1, address to)']);
const SYNC_IFACE = new ethers.Interface(['event Sync(uint112 reserve0, uint112 reserve1)']);
function dataLenBytes(log) {
    return ((log.data?.length || 2) - 2) / 2;
}
export function startPancakeV2Adapter(provider, chainId, onEvents) {
    const poller = new BlockPoller(provider, { pollIntervalMs: 5000, maxBlocksPerQuery: 900, backfillBlocks: 3000 });
    const trackedPairs = new Set(SEED_PAIRS.map(a => a.toLowerCase()));
    const pairCache = new PairCache(provider);
    async function handleRange(from, to) {
        const logs = [];
        const factoryLogs = await getLogsSafe(provider, { address: PANCAKE_V2_FACTORY.toLowerCase(), topics: [PAIR_CREATED_TOPIC] }, from, to);
        for (const l of factoryLogs) {
            try {
                // topics[3] contains pair address in Pancake/Uniswap V2 factory
                const pair = ethers.getAddress('0x' + l.topics[3].slice(26));
                trackedPairs.add(pair.toLowerCase());
                logs.push(l);
            }
            catch (e) {
                logger.warn('PancakeV2 PairCreated parse failed', e);
            }
        }
        if (trackedPairs.size) {
            const addresses = Array.from(trackedPairs).map(a => ethers.getAddress(a));
            const pairLogs = await getLogsSafe(provider, { address: addresses, topics: [[SWAP_TOPIC, MINT_TOPIC, BURN_TOPIC, SYNC_TOPIC]] }, from, to);
            logs.push(...pairLogs);
        }
        if (!logs.length)
            return;
        const events = [];
        for (const l of logs) {
            try {
                const topic0 = l.topics[0];
                const len = dataLenBytes(l);
                if (topic0 === PAIR_CREATED_TOPIC)
                    continue;
                const pair = ethers.getAddress(l.address);
                const info = await pairCache.getPairInfo(pair);
                const bn = Number(l.blockNumber);
                const block = await provider.getBlock(bn);
                const ts = new Date(Number(block?.timestamp) * 1000).toISOString();
                if (topic0 === SWAP_TOPIC) {
                    if (len < 128) {
                        continue;
                    }
                    const parsed = SWAP_IFACE.parseLog(l);
                    const { sender, amount0In, amount1In, amount0Out, amount1Out, to } = parsed.args;
                    const amount0InS = amount0In.toString();
                    const amount1InS = amount1In.toString();
                    const amount0OutS = amount0Out.toString();
                    const amount1OutS = amount1Out.toString();
                    let tokenIn = info.token0;
                    let tokenOut = info.token1;
                    let amountIn = amount0InS !== '0' ? amount0InS : amount1InS;
                    let amountOut = amount0OutS !== '0' ? amount0OutS : amount1OutS;
                    if (amount1InS !== '0' || amount1OutS !== '0') {
                        tokenIn = (amount1InS !== '0' ? info.token1 : info.token0);
                        tokenOut = (amount1OutS !== '0' ? info.token1 : info.token0);
                    }
                    events.push({
                        kind: 'swap',
                        data: {
                            chainId,
                            protocol: 'pancakeswap_v2',
                            poolAddress: pair,
                            transactionHash: l.transactionHash,
                            logIndex: Number(l.index),
                            blockNumber: bn,
                            blockTimestamp: ts,
                            sender: sender ? ethers.getAddress(sender) : null,
                            recipient: to ? ethers.getAddress(to) : null,
                            tokenIn,
                            tokenOut,
                            amountIn,
                            amountOut,
                            amount0: (BigInt(amount0OutS) - BigInt(amount0InS)).toString(),
                            amount1: (BigInt(amount1OutS) - BigInt(amount1InS)).toString(),
                            traceId: `pancakeswap_v2:${l.transactionHash}:${l.index}`
                        }
                    });
                }
                else if (topic0 === MINT_TOPIC) {
                    if (len < 64) {
                        continue;
                    }
                    const parsed = MINT_IFACE.parseLog(l);
                    const { amount0, amount1 } = parsed.args;
                    events.push({
                        kind: 'liquidity',
                        data: {
                            chainId,
                            protocol: 'pancakeswap_v2',
                            poolAddress: pair,
                            transactionHash: l.transactionHash,
                            logIndex: Number(l.index),
                            blockNumber: bn,
                            blockTimestamp: ts,
                            action: 'mint',
                            token0: info.token0,
                            token1: info.token1,
                            amount0: amount0.toString(),
                            amount1: amount1.toString(),
                            liquidity: undefined,
                            traceId: `pancakeswap_v2:${l.transactionHash}:${l.index}`
                        }
                    });
                }
                else if (topic0 === BURN_TOPIC) {
                    if (len < 64) {
                        continue;
                    }
                    const parsed = BURN_IFACE.parseLog(l);
                    const { amount0, amount1 } = parsed.args;
                    events.push({
                        kind: 'liquidity',
                        data: {
                            chainId,
                            protocol: 'pancakeswap_v2',
                            poolAddress: pair,
                            transactionHash: l.transactionHash,
                            logIndex: Number(l.index),
                            blockNumber: bn,
                            blockTimestamp: ts,
                            action: 'burn',
                            token0: info.token0,
                            token1: info.token1,
                            amount0: amount0.toString(),
                            amount1: amount1.toString(),
                            liquidity: undefined,
                            traceId: `pancakeswap_v2:${l.transactionHash}:${l.index}`
                        }
                    });
                }
                else if (topic0 === SYNC_TOPIC) {
                    if (len < 64) {
                        continue;
                    }
                    const parsed = SYNC_IFACE.parseLog(l);
                    const { reserve0, reserve1 } = parsed.args;
                    events.push({
                        kind: 'liquidity',
                        data: {
                            chainId,
                            protocol: 'pancakeswap_v2',
                            poolAddress: pair,
                            transactionHash: l.transactionHash,
                            logIndex: Number(l.index),
                            blockNumber: bn,
                            blockTimestamp: ts,
                            action: 'sync',
                            token0: info.token0,
                            token1: info.token1,
                            amount0: reserve0.toString(),
                            amount1: reserve1.toString(),
                            liquidity: undefined,
                            traceId: `pancakeswap_v2:${l.transactionHash}:${l.index}`
                        }
                    });
                }
            }
            catch (e) {
                logger.warn('PancakeV2 log parsing error', e);
            }
        }
        if (events.length)
            await onEvents(events);
    }
    poller.loop(handleRange);
}
