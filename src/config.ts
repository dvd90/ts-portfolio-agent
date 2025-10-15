export const CONFIG = {
  max_position_pct: 0.12, // 12%
  target_position_pct: 0.08,
  max_positions: 15,
  rebalance_threshold: 0.25,
  cash_usd: 10000,
  stop_loss_pct: 0.15,
  take_profit_pct: 0.30,
  universe: [
    'AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','AVGO','AMD','CRM'
  ],
  lookback_days: 400
} as const;
