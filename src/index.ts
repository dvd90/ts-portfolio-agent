import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { CONFIG } from './config.js';
import { Holding } from './types.js';
import { fetchCloseSeries, lastPrice } from './data.js';
import { computeSignals, evaluatePortfolio } from './logic.js';
import { writeMarkdownReport } from './report.js';

function loadPortfolio(csvPath: string): Holding[] {
  const csv = fs.readFileSync(csvPath, 'utf8');
  const rows = parse(csv, { columns: true, skip_empty_lines: true, trim: true });
  return rows.map((r: any) => ({
    ticker: String(r.ticker).toUpperCase().trim(),
    shares: Number(r.shares),
    cost_basis: Number(r.cost_basis),
  }));
}

async function main() {
  const portfolioPath = path.join(process.cwd(), 'data', 'portfolio.csv');
  const pf = loadPortfolio(portfolioPath);

  const tickers = Array.from(new Set([...pf.map(h => h.ticker), ...CONFIG.universe]));
  const { data } = await fetchCloseSeries(tickers, CONFIG.lookback_days);

  const signals = computeSignals(data);

  // Snapshot with last prices
  const snapshot = pf.map((h) => {
    const lp = lastPrice(data[h.ticker] || []);
    const mv = (lp ?? 0) * h.shares;
    return { ticker: h.ticker, shares: h.shares, cost_basis: h.cost_basis, last_price: lp ?? 0, market_value: mv };
  });

  const suggestions = evaluatePortfolio(pf, signals, CONFIG);

  const reportPath = writeMarkdownReport(suggestions, snapshot);
  console.log(`Report written to: ${reportPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
