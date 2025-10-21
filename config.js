import 'dotenv/config';
function requireEnv(name, fallback) {
    const val = process.env[name] ?? fallback;
    if (!val) {
        throw new Error(`Missing required env var ${name}`);
    }
    return val;
}
export const config = {
    ethRpcUrl: requireEnv('ETH_RPC_URL'),
    bscRpcUrl: requireEnv('BSC_RPC_URL'),
    clickhouse: {
        url: requireEnv('CLICKHOUSE_URL', 'http://localhost:8123'),
        user: requireEnv('CLICKHOUSE_USER', 'default'),
        password: process.env.CLICKHOUSE_PASSWORD ?? '',
        database: requireEnv('CLICKHOUSE_DATABASE', 'dex_events')
    },
    networkConcurrency: parseInt(process.env.NETWORK_CONCURRENCY || '4', 10)
};
