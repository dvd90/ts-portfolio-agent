# ts-portfolio-agent

A rules-based portfolio advisor in TypeScript that uses the Yahoo Finance MCP server for real-time market data.

## Prerequisites

### Yahoo Finance MCP Server (Required for Real Data)

This project uses the [Yahoo Finance MCP server](https://mcpmarket.com/server/yahoo-finance) to fetch market data.

**To use real market data**, you need to install and configure the MCP server:

```bash
# Install the Yahoo Finance MCP server (one-time install)
npm install -g @onori/yfinance-mcp-server

# Or use via npx (downloads on each run)
npx @onori/yfinance-mcp-server
```

Then add it to your MCP settings (usually in `~/.config/claude/mcp.json` or your IDE's MCP configuration):

```json
{
  "mcpServers": {
    "yfinance": {
      "command": "npx",
      "args": ["-y", "@onori/yfinance-mcp-server"]
    }
  }
}
```

For Cursor IDE, add to your settings:
```json
{
  "mcpServers": {
    "yfinance": {
      "command": "npx",
      "args": ["@onori/yfinance-mcp-server"]
    }
  }
}
```

**Note:** Without the MCP server, the application will run with mock data for development and testing purposes.

## Quick start
1. Install deps:
   ```bash
   npm i
   ```
2. Edit `data/portfolio.csv` with your holdings.
3. Run in dev mode (no build required):
   ```bash
   npm run dev
   ```
   or build & run for production:
   ```bash
   npm run build
   npm start
   ```
4. A Markdown report will be written to `reports/YYYY-MM-DD.md`.

## Portfolio CSV schema
```csv
ticker,shares,cost_basis
AAPL,50,165.20
MSFT,10,295.00
NVDA,5,610.00
```

## Signals & Rules
- **Signals:** MA50 vs MA200 (trend), RSI-14 (momentum), price vs 52w high.
- **Buy:** score ≥ 2, RSI ≤ 65, within max position & slots.
- **Trim/Sell:** stop-loss / take-profit; MA50 < MA200; RSI > 70; above max position size.

## Config
Edit `src/config.ts` to set position limits, cash, universe, etc.

## GitHub Actions (automation)
- Workflow at `.github/workflows/agent.yml` builds and runs daily.
- Commits the generated report back to the repo.
- Optionally publish GitHub Pages from `/reports`.

## Data Source

This project uses the **Yahoo Finance MCP server** for fetching market data:
- No API keys required
- Free to use
- Real-time market data through MCP integration
- Falls back to mock data when MCP is not available (for development/testing)

To use real market data, ensure the Yahoo Finance MCP server is installed and configured (see Prerequisites section above).

## Notes
- Adjust the cron schedule in `.github/workflows/agent.yml` if you want to align with your trading hours/timezone.
- Consider adding backtests before trading real money.
- For custom data sources, modify `src/data.ts` to implement your own data fetching logic.

> ⚠️ Not investment advice. Use for education/backtesting/paper trading first.
