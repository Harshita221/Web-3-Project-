# ClickHouse Cluster Setup

This directory contains the Docker Compose configuration for a 3-replica ClickHouse cluster with ClickHouse Keeper coordination.

## Architecture

- **3 ClickHouse Servers** (ch1, ch2, ch3) - Data storage replicas
- **3 ClickHouse Keeper Nodes** (keeper1, keeper2, keeper3) - Metadata coordination
- **Custom Network** - Isolated network for cluster communication

## Quick Start

```bash
# Start the cluster
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f

# Stop the cluster
docker-compose down
```

## Configuration Files

- `docker-compose.yml` - Main cluster configuration
- `keeper/keeperX.xml` - Keeper node configurations
- `server/common/` - Common ClickHouse server settings
- `server/chX/` - Individual server configurations

## Cluster Details

### ClickHouse Servers
- **ch1**: Primary server (port 8123, 9000 exposed)
- **ch2**: Replica server (internal ports)
- **ch3**: Replica server (internal ports)

### ClickHouse Keeper
- **keeper1**: Primary keeper (port 9181 exposed)
- **keeper2**: Keeper replica (internal ports)
- **keeper3**: Keeper replica (internal ports)

## Data Persistence

Data is persisted in Docker volumes:
- `clickhouse_data_ch1`
- `clickhouse_data_ch2`
- `clickhouse_data_ch3`

## Monitoring

```bash
# Check cluster health
docker exec ch1 clickhouse-client --query "SELECT * FROM system.clusters"

# Check replicas
docker exec ch1 clickhouse-client --query "SELECT * FROM system.replicas"

# Check tables
docker exec ch1 clickhouse-client --query "SHOW TABLES FROM dex_events"
```

## Troubleshooting

### Common Issues

1. **Port conflicts**: Ensure ports 8123, 9000, 9181 are available
2. **Memory issues**: Increase Docker memory allocation
3. **Startup time**: Wait 10-15 seconds for all nodes to initialize

### Reset Cluster

```bash
# Stop and remove all data
docker-compose down -v
docker-compose up -d
```

## Production Considerations

For production deployment:
- Use persistent volumes for data
- Configure proper resource limits
- Set up monitoring and alerting
- Use external ClickHouse Keeper for better coordination
- Implement backup strategies
