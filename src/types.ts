export type Holding = {
  ticker: string;
  shares: number;
  cost_basis: number; // per share
};

export type SignalRow = {
  price: number;
  ma50: number;
  ma200: number;
  rsi14: number;
  relTo52wHigh: number; // 0..1
  trendUp: boolean;
  rsiMid: boolean; // 45..65
  nearHigh: boolean; // within 10%
  score: number; // 0..3
};

export type Suggestion = {
  ticker: string;
  score: number;
  price: number;
  current_value: number;
  suggested_action: 'BUY' | 'TRIM' | 'SELL' | 'HOLD';
  rationale: string;
  target_shares: number; // for BUY/HOLD sizing
};
