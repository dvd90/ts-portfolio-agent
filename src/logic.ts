import { Holding, SignalRow, Suggestion } from './types.js';
import { rsi } from './indicators.js';

export function computeSignals(priceMap: Record<string, number[]>): Record<string, SignalRow> {
  const out: Record<string, SignalRow> = {};
  for (const [t, s] of Object.entries(priceMap)) {
    if (!s || s.length < 220) continue;
    const ma = (arr: number[], n: number) => arr.map((_, i) => (i + 1 < n ? NaN : avg(arr.slice(i + 1 - n, i + 1))));
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

    const ma50 = ma(s, 50);
    const ma200 = ma(s, 200);
    const r = rsi(s, 14);
    const max252 = s.map((_, i) => (i + 1 < 252 ? NaN : Math.max(...s.slice(i + 1 - 252, i + 1))));

    const price = s[s.length - 1]!;
    const v: SignalRow = {
      price,
      ma50: ma50[ma50.length - 1]!,
      ma200: ma200[ma200.length - 1]!,
      rsi14: r[r.length - 1]!,
      relTo52wHigh: price / (max252[max252.length - 1]! || price),
      trendUp: (ma50[ma50.length - 1]! > ma200[ma200.length - 1]!),
      rsiMid: (() => { const x = r[r.length - 1]!; return x >= 45 && x <= 65; })(),
      nearHigh: (() => price / (max252[max252.length - 1]! || price) >= 0.9)(),
      score: 0,
    };
    v.score = (v.trendUp ? 1 : 0) + (v.rsiMid ? 1 : 0) + (v.nearHigh ? 1 : 0);
    out[t] = v;
  }
  return out;
}

export function evaluatePortfolio(
  pf: Holding[],
  signals: Record<string, SignalRow>,
  cfg: {
    max_position_pct: number;
    target_position_pct: number;
    max_positions: number;
    rebalance_threshold: number;
    cash_usd: number;
    stop_loss_pct: number;
    take_profit_pct: number;
    universe: readonly string[];
  }
): Suggestion[] {
  const lastPrices: Record<string, number> = Object.fromEntries(
    Object.entries(signals).map(([t, s]) => [t, s.price])
  );

  const pfVal = pf.reduce((sum, h) => sum + (lastPrices[h.ticker] ?? 0) * h.shares, 0);
  const totalEquity = pfVal + cfg.cash_usd;
  const targetVal = cfg.target_position_pct * totalEquity;
  const maxVal = cfg.max_position_pct * totalEquity;

  const rows: Suggestion[] = [];

  // Evaluate existing holdings
  for (const h of pf) {
    const s = signals[h.ticker];
    const price = lastPrices[h.ticker];
    if (!s || !price) continue;
    const mv = h.shares * price;

    let action: Suggestion['suggested_action'] = 'HOLD';
    const reason: string[] = [];

    const drawdown = (price - h.cost_basis) / h.cost_basis;
    if (drawdown <= -cfg.stop_loss_pct) { action = 'SELL'; reason.push(`Stop-loss breached (${(drawdown*100).toFixed(1)}%)`); }
    else if (drawdown >= cfg.take_profit_pct) { action = 'TRIM'; reason.push(`Take-profit reached (${(drawdown*100).toFixed(1)}%)`); }

    if (!s.trendUp) { if (action === 'HOLD') action = 'TRIM'; reason.push('Trend down (MA50 < MA200)'); }
    if (s.rsi14 > 70) { if (action === 'HOLD') action = 'TRIM'; reason.push('RSI > 70'); }
    if (mv > maxVal) { action = 'TRIM'; reason.push('Above max position size'); }

    const tgtShares = Math.floor(targetVal / s.price);
    rows.push({
      ticker: h.ticker,
      score: s.score,
      price: s.price,
      current_value: mv,
      suggested_action: action,
      rationale: reason.length ? reason.join('; ') : 'Within guardrails',
      target_shares: tgtShares
    });
  }

  // New buys from universe
  const held = new Set(pf.map((h) => h.ticker));
  const slotsLeft = Math.max(cfg.max_positions - held.size, 0);

  const candidates = Object.entries(signals)
    .filter(([t]) => cfg.universe.includes(t) && !held.has(t))
    .filter(([, s]) => s.score >= 2 && s.rsi14 <= 65)
    .sort((a,b) => (b[1].score - a[1].score) || (b[1].relTo52wHigh - a[1].relTo52wHigh))
    .slice(0, slotsLeft);

  let cash = cfg.cash_usd;
  for (const [t, s] of candidates) {
    if (cash <= 0) break;
    const alloc = Math.min(targetVal, cash);
    const shares = Math.floor(alloc / s.price);
    if (shares <= 0) continue;
    rows.push({
      ticker: t,
      score: s.score,
      price: s.price,
      current_value: 0,
      suggested_action: 'BUY',
      rationale: 'Trend up; healthy RSI; near 52w high',
      target_shares: shares,
    });
    cash -= shares * s.price;
  }

  // Sort actions by priority then score
  const order = { SELL: 0, TRIM: 1, BUY: 2, HOLD: 3 } as const;
  return rows.sort((a,b) => (order[a.suggested_action] - order[b.suggested_action]) || (b.score - a.score));
}
