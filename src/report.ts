import fs from 'node:fs';
import path from 'node:path';
import dayjs from 'dayjs';
import { Suggestion } from './types.js';

export function writeMarkdownReport(
  suggestions: Suggestion[],
  portfolioSnap: { ticker: string; shares: number; cost_basis: number; last_price: number; market_value: number; }[]
) {
  const date = dayjs().format('YYYY-MM-DD');
  const outDir = path.join(process.cwd(), 'reports');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const fp = path.join(outDir, `${date}.md`);

  const totalMV = portfolioSnap.reduce((s, r) => s + r.market_value, 0);
  const md = [
    `# Portfolio Report — ${date}`,
    '',
    '## Snapshot',
    '',
    '| Ticker | Shares | Cost Basis | Last Price | Market Value |',
    '|---|---:|---:|---:|---:|',
    ...portfolioSnap.map(r => `| ${r.ticker} | ${r.shares} | ${r.cost_basis.toFixed(2)} | ${r.last_price.toFixed(2)} | ${r.market_value.toFixed(2)} |`),
    '',
    `**Total Market Value:** ${totalMV.toFixed(2)}`,
    '',
    '## Suggestions',
    '',
    '| Action | Ticker | Score | Price | Current Value | Target Shares | Rationale |',
    '|---|---|---:|---:|---:|---:|---|',
    ...suggestions.map(s => `| ${s.suggested_action} | ${s.ticker} | ${s.score} | ${s.price.toFixed(2)} | ${s.current_value.toFixed(2)} | ${s.target_shares} | ${s.rationale} |`),
    '',
    '> Not investment advice. For education/backtesting only.'
  ].join('\n');

  fs.writeFileSync(fp, md, 'utf8');
  return fp;
}
