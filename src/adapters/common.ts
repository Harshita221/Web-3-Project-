import { ethers } from 'ethers';
import { logger } from '../utils/logger.js';
import type { Address } from '../schema/dex.js';

export type BlockPollerOptions = {
	startBlock?: number;
	pollIntervalMs?: number;
	maxBlocksPerQuery?: number;
	backfillBlocks?: number;
};

function sleep(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BlockPoller {
	private provider: ethers.JsonRpcProvider;
	private currentBlock: number | null = null;
	private readonly pollIntervalMs: number;
	private readonly maxBlocks: number;
	private readonly backfillBlocks: number;

	constructor(provider: ethers.JsonRpcProvider, opts?: BlockPollerOptions) {
		this.provider = provider;
		this.pollIntervalMs = opts?.pollIntervalMs ?? 7000; // slower polling to avoid bursts
		this.maxBlocks = Math.min(opts?.maxBlocksPerQuery ?? 500, 500); // well below 1k
		this.backfillBlocks = opts?.backfillBlocks ?? 500; // light backfill
		if (opts?.startBlock) this.currentBlock = opts.startBlock;
	}

	async loop(onRange: (from: number, to: number) => Promise<void>): Promise<never> {
		if (this.currentBlock == null) {
			const latest = await this.provider.getBlockNumber();
			this.currentBlock = Math.max(0, latest - this.backfillBlocks);
		}
		while (true) {
			try {
				const latest = await this.provider.getBlockNumber();
				if (latest >= this.currentBlock) {
					let from = this.currentBlock + 1;
					while (from <= latest) {
						const to = Math.min(from + this.maxBlocks - 1, latest);
						await onRange(from, to);
						this.currentBlock = to;
						from = to + 1;
					}
				}
			} catch (e) {
				logger.error('Block poller error', e);
			}
			await sleep(this.pollIntervalMs);
		}
	}
}

export type PairInfo = {
	address: Address;
	token0: Address;
	token1: Address;
};

export class PairCache {
	private readonly provider: ethers.JsonRpcProvider;
	private readonly cache = new Map<string, PairInfo>();

	constructor(provider: ethers.JsonRpcProvider) {
		this.provider = provider;
	}

	async getPairInfo(pairAddress: string): Promise<PairInfo> {
		const key = pairAddress.toLowerCase();
		const existing = this.cache.get(key);
		if (existing) return existing;
		const abi = [
			'function token0() view returns (address)',
			'function token1() view returns (address)'
		];
		const c = new ethers.Contract(pairAddress, abi, this.provider);
		const [t0, t1] = await Promise.all([c.token0(), c.token1()]);
		const info: PairInfo = {
			address: ethers.getAddress(pairAddress) as Address,
			token0: ethers.getAddress(t0) as Address,
			token1: ethers.getAddress(t1) as Address
		};
		this.cache.set(key, info);
		return info;
	}
}

export async function getLogsSafe(
	provider: ethers.JsonRpcProvider,
	baseFilter: Omit<ethers.Filter, 'fromBlock' | 'toBlock' | 'address'> & { address?: string | string[] },
	fromBlock: number,
	toBlock: number,
	opts?: { maxDepth?: number; rateLimitMs?: number; addressChunkSize?: number }
): Promise<ethers.Log[]> {
	const maxDepth = opts?.maxDepth ?? 6;
	const rateLimitMs = opts?.rateLimitMs ?? 2000;
	const addressChunkSize = opts?.addressChunkSize ?? 20;

	async function inner(f: number, t: number, depth: number): Promise<ethers.Log[]> {
		try {
			const addresses = Array.isArray(baseFilter.address) ? baseFilter.address : (baseFilter.address ? [baseFilter.address] : undefined);
			if (addresses && addresses.length > addressChunkSize) {
				const chunks: string[][] = [];
				for (let i = 0; i < addresses.length; i += addressChunkSize) chunks.push(addresses.slice(i, i + addressChunkSize));
				const results: ethers.Log[][] = [];
				for (const chunk of chunks) {
					const logs = await provider.getLogs({ ...baseFilter, address: chunk, fromBlock: f, toBlock: t });
					results.push(logs);
					await sleep(250);
				}
				return results.flat();
			}
			return await provider.getLogs({ ...baseFilter, fromBlock: f, toBlock: t });
		} catch (e: any) {
			const msg = String(e?.message || e);
			if ((msg.includes('range is too large') || msg.includes('block range is too large')) && depth < maxDepth) {
				const mid = Math.floor((f + t) / 2);
				const [a, b] = await Promise.all([
					inner(f, mid, depth + 1),
					inner(mid + 1, t, depth + 1)
				]);
				return [...a, ...b];
			}
			if ((msg.includes('rate limit') || msg.includes('too many requests') || msg.includes('-32005'))) {
				await sleep(rateLimitMs);
				return inner(f, t, depth);
			}
			throw e;
		}
	}

	return inner(fromBlock, toBlock, 0);
}
