import dayjs from 'dayjs';
import { execSync } from 'child_process';

/**
 * This implementation fetches real Yahoo Finance data by calling the MCP server directly.
 *
 * The MCP Yahoo Finance server should be available via npx.
 * If not available, it falls back to mock data.
 */

// Type for historical price data
interface HistoricalDataPoint {
  date: string;
  close: number;
  high: number;
  low: number;
  open: number;
  volume: number;
}

async function fetchHistoricalPrices(symbol: string, startDate: string, endDate: string): Promise<HistoricalDataPoint[]> {
  try {
    // Calculate the period in days
    const start = new Date(startDate);
    const end = new Date(endDate);
    const days = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    // Convert to period format (e.g., "1y", "6mo", "1mo")
    let period = '1y';
    if (days > 730) period = '2y';
    else if (days > 365) period = '1y';
    else if (days > 180) period = '6mo';
    else if (days > 90) period = '3mo';
    else period = '1mo';

    // Call the MCP server tool directly
    // Format the JSON-RPC request
    const request = {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'getStockHistory',
        arguments: {
          symbol: symbol,
          period: period,
          interval: '1d',
        }
      }
    };

    // Execute the MCP server command
    const result = execSync(
      `echo '${JSON.stringify(request)}' | npx -y @onori/yfinance-mcp-server`,
      { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }
    );

    // Parse the JSON-RPC response
    // Filter out the experimental warning and deprecation notice lines
    const lines = result.split('\n').filter(line => {
      const trimmed = line.trim();
      return trimmed &&
        !trimmed.includes('ExperimentalWarning') &&
        !trimmed.includes('Use `node') &&
        !trimmed.includes('[Deprecated]') &&
        !trimmed.startsWith('(');
    });

    for (const line of lines) {
      try {
        const response = JSON.parse(line);
        if (response.result && response.result.content) {
          const content = response.result.content;
          if (Array.isArray(content) && content[0]?.text) {
            const data = JSON.parse(content[0].text);
            // Map the response fields to our HistoricalDataPoint format
            return data.map((item: any) => ({
              date: item.date,
              close: item.close,
              high: item.high,
              low: item.low,
              open: item.open,
              volume: item.volume
            }));
          }
        }
      } catch (parseError) {
        // Continue trying other lines
        continue;
      }
    }

    return [];
  } catch (err) {
    console.warn(`Failed to fetch data for ${symbol} via MCP:`, err instanceof Error ? err.message : err);
    return [];
  }
}

export async function fetchCloseSeries(tickers: string[], lookbackDays: number) {
  const endDate = dayjs();
  const startDate = dayjs().subtract(lookbackDays * 1.4, 'day');
  const result: Record<string, number[]> = {};
  const index: Date[] = [];

  // Try to use MCP first
  let useMCP = true;
  try {
    execSync('npx -y @onori/yfinance-mcp-server --version', { stdio: 'ignore' });
  } catch {
    console.warn('MCP Yahoo Finance server not available. Using mock data for development.');
    useMCP = false;
  }

  if (!useMCP) {
    return generateMockData(tickers, lookbackDays);
  }

  for (const t of tickers) {
    try {
      const histData = await fetchHistoricalPrices(
        t,
        startDate.format('YYYY-MM-DD'),
        endDate.format('YYYY-MM-DD')
      );

      if (histData && histData.length > 0) {
        const closes = histData.map((h: HistoricalDataPoint) => h.close).filter((x): x is number => typeof x === 'number');

        // set index based on the longest series
        if (histData.length > index.length) {
          index.length = 0;
          histData.forEach((h: HistoricalDataPoint) => {
            if (h.date) index.push(new Date(h.date));
          });
        }
        result[t] = closes;
      } else {
        console.warn(`No data returned for ${t}, using mock data`);
        const mockData = generateMockData([t], lookbackDays);
        result[t] = mockData.data[t];
      }
    } catch (err) {
      console.warn(`Failed to fetch data for ${t}:`, err instanceof Error ? err.message : err);
      const mockData = generateMockData([t], lookbackDays);
      result[t] = mockData.data[t];
    }
  }

  return { index, data: result };
}

function generateMockData(tickers: string[], lookbackDays: number) {
  const result: Record<string, number[]> = {};
  const index: Date[] = [];

  // Generate mock price data for testing
  const days = Math.floor(lookbackDays * 1.4);
  for (let i = 0; i < days; i++) {
    index.push(dayjs().subtract(days - i, 'day').toDate());
  }

  for (const t of tickers) {
    // Generate somewhat realistic price movements
    const basePrice = 100 + Math.random() * 400;
    const prices: number[] = [];
    let currentPrice = basePrice;

    for (let i = 0; i < days; i++) {
      const change = (Math.random() - 0.5) * currentPrice * 0.03; // 3% max daily move
      currentPrice = Math.max(currentPrice + change, basePrice * 0.5); // Don't drop below 50% of base
      prices.push(currentPrice);
    }

    result[t] = prices;
  }

  return { index, data: result };
}

export function lastPrice(series: number[]): number | undefined {
  return series?.[series.length - 1];
}
