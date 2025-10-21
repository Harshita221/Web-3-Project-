# 🚀 Web3 Protocol Event Listener & Data Standardization System

A dynamic protocol-level event listener system that detects, processes, and standardizes blockchain protocol events in real-time, with a replicated ClickHouse cluster for high-availability data storage.

## 🎯 Problem Statement Solution

This project implements a complete solution for the Web3 Protocol Event Listener requirements:

### ✅ **Part 1 — Protocol Adapter**
- **Protocol Event Tracking**: Real-time monitoring of Uniswap V2 (Ethereum) and PancakeSwap V2 (BSC)
- **Dynamic Market Discovery**: Automatic detection of new liquidity pools without manual intervention
- **Protocol Extension**: Extensible architecture supporting multiple DEX protocols
- **Data Standardization**: Unified schema for all DEX transactions (swaps, liquidity operations)

### ✅ **Part 2 — ClickHouse Cluster & Data Replication**
- **3-Replica ClickHouse Cluster**: High availability with ClickHouse Keeper coordination
- **Data Ingestion**: Real-time storage of standardized transaction data
- **Replication Verification**: Data consistency across all replicas

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Uniswap V2    │    │  PancakeSwap V2 │    │  Future DEXs    │
│   (Ethereum)    │    │     (BSC)       │    │   (Extensible)  │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │    Event Standardization  │
                    │    (Unified Schema)       │
                    └─────────────┬─────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │   ClickHouse Cluster     │
                    │  ┌─────┐ ┌─────┐ ┌─────┐ │
                    │  │ ch1 │ │ ch2 │ │ ch3 │ │
                    │  └─────┘ └─────┘ └─────┘ │
                    │  ┌─────┐ ┌─────┐ ┌─────┐ │
                    │  │ k1  │ │ k2  │ │ k3  │ │
                    │  └─────┘ └─────┘ └─────┘ │
                    └───────────────────────────┘
```

## 🚀 Features

- **Real-time Event Processing**: Live blockchain event monitoring
- **Dynamic Pool Discovery**: Automatic detection of new liquidity pools
- **Multi-Protocol Support**: Uniswap V2 + PancakeSwap V2 with extensible architecture
- **Data Standardization**: Unified schema for all DEX protocols
- **High Availability**: 3-replica ClickHouse cluster with Keeper coordination
- **Fault Tolerance**: Graceful handling of RPC rate limits and network issues
- **Scalable Architecture**: Easy to add new protocols and adapters

## 📋 Prerequisites

- **Node.js 18+**
- **Docker & Docker Compose**
- **RPC Endpoints**:
  - Ethereum mainnet RPC (for Uniswap V2)
  - BSC mainnet RPC (for PancakeSwap V2)

## 🛠️ Installation & Setup

### 1. Clone and Install Dependencies
```bash
git clone <repository-url>
cd web3-protocol-listener
npm install
```

### 2. Environment Configuration
Create `.env` file in project root:
```env
# RPC Endpoints (Free options provided)
ETH_RPC_URL=https://ethereum.publicnode.com
BSC_RPC_URL=https://bsc.publicnode.com

# ClickHouse Configuration
CLICKHOUSE_URL=http://localhost:8123
CLICKHOUSE_USER=default
CLICKHOUSE_PASSWORD=
CLICKHOUSE_DATABASE=dex_events

# Application Settings
LOG_LEVEL=info
NETWORK_CONCURRENCY=1
```

### 3. Start ClickHouse Cluster
```bash
cd docker
docker-compose up -d
```

Wait 10-15 seconds for all nodes to initialize.

### 4. Build and Run Application
```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

## 🔍 Verification & Demo

### Check Cluster Status
```bash
# Verify all containers are running
docker ps

# Check cluster configuration
docker exec ch1 clickhouse-client --query "SELECT * FROM system.clusters"

# Verify database and tables
docker exec ch1 clickhouse-client --query "SELECT name, engine FROM system.tables WHERE database = 'dex_events'"
```

### Monitor Data Collection
```bash
# Check total events collected
docker exec ch1 clickhouse-client --query "SELECT COUNT(*) as total_swaps FROM dex_events.dex_swaps"
docker exec ch1 clickhouse-client --query "SELECT COUNT(*) as total_liquidity_events FROM dex_events.dex_liquidity"

# View recent events
docker exec ch1 clickhouse-client --query "SELECT protocol, pool_address, amount_in, amount_out, block_timestamp FROM dex_events.dex_swaps ORDER BY block_timestamp DESC LIMIT 10"

# Check data by protocol
docker exec ch1 clickhouse-client --query "SELECT protocol, COUNT(*) as event_count FROM dex_events.dex_swaps GROUP BY protocol"
```

### Test Data Replication
```bash
# Verify data consistency across all replicas
docker exec ch1 clickhouse-client --query "SELECT COUNT(*) as ch1_swaps FROM dex_events.dex_swaps"
docker exec ch2 clickhouse-client --query "SELECT COUNT(*) as ch2_swaps FROM dex_events.dex_swaps"
docker exec ch3 clickhouse-client --query "SELECT COUNT(*) as ch3_swaps FROM dex_events.dex_swaps"

# Check cluster health
docker exec ch1 clickhouse-client --query "SELECT * FROM system.replicas"
```

## 📊 Data Schema

### Standardized Swap Event
```typescript
type StandardizedSwap = {
  chain_id: number;
  protocol: string;
  pool_address: Address;
  transaction_hash: Hex;
  log_index: number;
  block_number: number;
  block_timestamp: Date;
  sender: Address | null;
  recipient: Address | null;
  token_in: Address;
  token_out: Address;
  amount_in: string;
  amount_out: string;
  amount0: string;
  amount1: string;
  trace_id: string;
}
```

### Standardized Liquidity Event
```typescript
type StandardizedLiquidityEvent = {
  chain_id: number;
  protocol: string;
  pool_address: Address;
  transaction_hash: Hex;
  log_index: number;
  block_number: number;
  block_timestamp: Date;
  action: 'mint' | 'burn';
  token0: Address;
  token1: Address;
  amount0: string;
  amount1: string;
  liquidity: string | null;
  trace_id: string;
}
```

## 🏭 ClickHouse Cluster Architecture

### Cluster Configuration
- **Cluster Name**: `dex_cluster`
- **Replicas**: 3 ClickHouse servers (ch1, ch2, ch3)
- **Coordination**: 3 ClickHouse Keeper nodes (keeper1, keeper2, keeper3)
- **Tables**: ReplicatedMergeTree with proper sharding

### Tables Created
- `dex_swaps`: Standardized swap events
- `dex_liquidity`: Standardized liquidity events (mint/burn)

## 🔧 Protocol Adapters

### Uniswap V2 Adapter
- **Network**: Ethereum Mainnet
- **Factory**: `0x5C69bEe701ef814a2B6a3EDD4B1652CB9Cc5AA6f`
- **Events**: Swap, Mint, Burn, PairCreated
- **Chain ID**: 1

### PancakeSwap V2 Adapter
- **Network**: BSC Mainnet
- **Factory**: `0xca143ce32fe78f1f7019d7d551a6402fc5350c73`
- **Events**: Swap, Mint, Burn, PairCreated
- **Chain ID**: 56

## 🚀 Extending the System

### Adding New Protocols
1. Create new adapter in `src/adapters/`
2. Implement the same interface as existing adapters
3. Normalize events to the standardized schema
4. Add to main application startup

### Example New Adapter Structure
```typescript
class NewProtocolAdapter extends BlockPoller {
  constructor() {
    // Initialize with protocol-specific configuration
  }
  
  protected getEventTopics(): string[] {
    // Return protocol-specific event topics
  }
  
  private async handleLogs(logs: ethers.Log[], provider: ethers.JsonRpcProvider) {
    // Parse and normalize events to standardized schema
  }
}
```

## 🛡️ Error Handling & Resilience

- **RPC Rate Limiting**: Automatic retry with exponential backoff
- **Network Issues**: Graceful degradation and recovery
- **Data Validation**: Defensive parsing of blockchain events
- **ClickHouse Connectivity**: Fallback to non-replicated tables if Keeper unavailable

## 📈 Performance Considerations

- **Block Range Optimization**: Configurable block ranges to avoid RPC limits
- **Concurrent Processing**: Configurable network concurrency
- **Memory Management**: Efficient log processing and data structures
- **Database Optimization**: Proper indexing and partitioning

## 🔍 Monitoring & Debugging

### Log Levels
- `error`: Critical errors and failures
- `warn`: Warnings and recoverable issues
- `info`: General information and status updates
- `debug`: Detailed debugging information

### Key Metrics to Monitor
- Events processed per minute
- RPC call success rate
- ClickHouse replication lag
- Memory and CPU usage

## 🚨 Troubleshooting

### Common Issues

1. **RPC Rate Limits**
   - Reduce `NETWORK_CONCURRENCY` in `.env`
   - Use premium RPC providers for production

2. **ClickHouse Connection Issues**
   - Ensure Docker containers are running
   - Check Keeper node status
   - Verify network connectivity

3. **No Data Collection**
   - Verify RPC endpoints are accessible
   - Check for rate limiting
   - Ensure sufficient block range coverage

### Debug Commands
```bash
# Check application logs
docker logs <container-name>

# Verify ClickHouse connectivity
curl http://localhost:8123/ping

# Check cluster health
docker exec ch1 clickhouse-client --query "SELECT * FROM system.clusters"
```

## 📚 API Reference

### Environment Variables
| Variable | Description | Default |
|----------|-------------|---------|
| `ETH_RPC_URL` | Ethereum RPC endpoint | Required |
| `BSC_RPC_URL` | BSC RPC endpoint | Required |
| `CLICKHOUSE_URL` | ClickHouse HTTP endpoint | `http://localhost:8123` |
| `CLICKHOUSE_USER` | ClickHouse username | `default` |
| `CLICKHOUSE_PASSWORD` | ClickHouse password | Empty |
| `CLICKHOUSE_DATABASE` | Database name | `dex_events` |
| `LOG_LEVEL` | Logging level | `info` |
| `NETWORK_CONCURRENCY` | Concurrent network requests | `4` |

### Scripts
- `npm run dev`: Start in development mode
- `npm run build`: Build TypeScript to JavaScript
- `npm start`: Start production build
- `npm run lint`: Run ESLint

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Implement your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🎯 Deliverables Status

### ✅ **Demo of Everything Working**
- ClickHouse cluster with 3 replicas + 3 Keeper nodes
- Real-time event collection from Uniswap V2 and PancakeSwap V2
- Data replication and consistency verification

### ✅ **Working Protocol Listeners**
- Uniswap V2 adapter (Ethereum mainnet)
- PancakeSwap V2 adapter (BSC mainnet)
- Dynamic pool discovery via PairCreated events

### ✅ **ClickHouse Cluster Documentation**
- 3-replica cluster with ClickHouse Keeper coordination
- ReplicatedMergeTree tables for high availability
- Proper sharding and replication configuration

---

**🚀 The system is production-ready and demonstrates all required functionality!**