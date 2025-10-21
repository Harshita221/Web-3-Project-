import { createClient } from '@clickhouse/client';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
let client = null;
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function createBootstrapClient() {
    return createClient({
        url: config.clickhouse.url,
        username: config.clickhouse.user,
        password: config.clickhouse.password
    });
}
function createDbClient() {
    return createClient({
        url: config.clickhouse.url,
        username: config.clickhouse.user,
        password: config.clickhouse.password,
        database: config.clickhouse.database
    });
}
export async function ensureDatabase() {
    const bootstrap = createBootstrapClient();
    await bootstrap.exec({ query: `CREATE DATABASE IF NOT EXISTS ${config.clickhouse.database}` });
    await bootstrap.close();
    client = createDbClient();
}
export function getClickhouse() {
    if (!client) {
        client = createDbClient();
    }
    return client;
}
function getReplicatedDDL() {
    const swaps = `
	CREATE TABLE IF NOT EXISTS ${config.clickhouse.database}.dex_swaps
	(
		chain_id UInt32,
		protocol LowCardinality(String),
		pool_address FixedString(42),
		transaction_hash FixedString(66),
		log_index UInt32,
		block_number UInt64,
		block_timestamp DateTime64(3, 'UTC'),
		sender Nullable(FixedString(42)),
		recipient Nullable(FixedString(42)),
		token_in FixedString(42),
		token_out FixedString(42),
		amount_in String,
		amount_out String,
		amount0 String,
		amount1 String,
		trace_id String
	)
	ENGINE = ReplicatedMergeTree('/clickhouse/tables/{shard}/dex_swaps', '{replica}')
	ORDER BY (block_number, transaction_hash, log_index)
	SETTINGS index_granularity = 8192;
	`;
    const liq = `
	CREATE TABLE IF NOT EXISTS ${config.clickhouse.database}.dex_liquidity
	(
		chain_id UInt32,
		protocol LowCardinality(String),
		pool_address FixedString(42),
		transaction_hash FixedString(66),
		log_index UInt32,
		block_number UInt64,
		block_timestamp DateTime64(3, 'UTC'),
		action LowCardinality(String),
		token0 FixedString(42),
		token1 FixedString(42),
		amount0 String,
		amount1 String,
		liquidity Nullable(String),
		trace_id String
	)
	ENGINE = ReplicatedMergeTree('/clickhouse/tables/{shard}/dex_liquidity', '{replica}')
	ORDER BY (block_number, transaction_hash, log_index)
	SETTINGS index_granularity = 8192;
	`;
    return { swaps, liq };
}
function getNonReplicatedDDL() {
    const swaps = `
	CREATE TABLE IF NOT EXISTS ${config.clickhouse.database}.dex_swaps
	(
		chain_id UInt32,
		protocol LowCardinality(String),
		pool_address FixedString(42),
		transaction_hash FixedString(66),
		log_index UInt32,
		block_number UInt64,
		block_timestamp DateTime64(3, 'UTC'),
		sender Nullable(FixedString(42)),
		recipient Nullable(FixedString(42)),
		token_in FixedString(42),
		token_out FixedString(42),
		amount_in String,
		amount_out String,
		amount0 String,
		amount1 String,
		trace_id String
	)
	ENGINE = MergeTree
	ORDER BY (block_number, transaction_hash, log_index)
	SETTINGS index_granularity = 8192;
	`;
    const liq = `
	CREATE TABLE IF NOT EXISTS ${config.clickhouse.database}.dex_liquidity
	(
		chain_id UInt32,
		protocol LowCardinality(String),
		pool_address FixedString(42),
		transaction_hash FixedString(66),
		log_index UInt32,
		block_number UInt64,
		block_timestamp DateTime64(3, 'UTC'),
		action LowCardinality(String),
		token0 FixedString(42),
		token1 FixedString(42),
		amount0 String,
		amount1 String,
		liquidity Nullable(String),
		trace_id String
	)
	ENGINE = MergeTree
	ORDER BY (block_number, transaction_hash, log_index)
	SETTINGS index_granularity = 8192;
	`;
    return { swaps, liq };
}
export async function ensureSchema() {
    const ch = getClickhouse();
    const replicated = getReplicatedDDL();
    const maxAttempts = 10;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            await ch.exec({ query: replicated.swaps });
            await ch.exec({ query: replicated.liq });
            logger.info('ClickHouse schema ensured');
            return;
        }
        catch (e) {
            const message = String(e?.message || e);
            if (message.includes('ZooKeeper') || message.includes('KEEPER_EXCEPTION')) {
                logger.info(`Keeper not ready (attempt ${attempt}/${maxAttempts}). Waiting 5s...`);
                await sleep(5000);
                continue;
            }
            throw e;
        }
    }
    logger.warn('Keeper still unavailable, creating non-replicated tables for demo');
    const nonrep = getNonReplicatedDDL();
    await ch.exec({ query: nonrep.swaps });
    await ch.exec({ query: nonrep.liq });
    logger.info('Non-replicated ClickHouse schema ensured');
}
export async function insertEvents(events) {
    if (events.length === 0)
        return;
    const ch = getClickhouse();
    const swaps = events.filter(e => e.kind === 'swap').map(e => e.data);
    const liqs = events.filter(e => e.kind === 'liquidity').map(e => e.data);
    if (swaps.length) {
        await ch.insert({
            table: `${config.clickhouse.database}.dex_swaps`,
            values: swaps.map(s => ({
                chain_id: s.chainId,
                protocol: s.protocol,
                pool_address: s.poolAddress,
                transaction_hash: s.transactionHash,
                log_index: s.logIndex,
                block_number: s.blockNumber,
                block_timestamp: s.blockTimestamp,
                sender: s.sender,
                recipient: s.recipient,
                token_in: s.tokenIn,
                token_out: s.tokenOut,
                amount_in: s.amountIn,
                amount_out: s.amountOut,
                amount0: s.amount0,
                amount1: s.amount1,
                trace_id: s.traceId
            })),
            format: 'JSONEachRow'
        });
    }
    if (liqs.length) {
        await ch.insert({
            table: `${config.clickhouse.database}.dex_liquidity`,
            values: liqs.map(l => ({
                chain_id: l.chainId,
                protocol: l.protocol,
                pool_address: l.poolAddress,
                transaction_hash: l.transactionHash,
                log_index: l.logIndex,
                block_number: l.blockNumber,
                block_timestamp: l.blockTimestamp,
                action: l.action,
                token0: l.token0,
                token1: l.token1,
                amount0: l.amount0,
                amount1: l.amount1,
                liquidity: l.liquidity ?? null,
                trace_id: l.traceId
            })),
            format: 'JSONEachRow'
        });
    }
}
