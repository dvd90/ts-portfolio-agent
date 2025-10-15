export function rsi(values: number[], period = 14): number[] {
  const deltas = values.map((v, i) => (i === 0 ? 0 : v - values[i - 1]));
  const ups = deltas.map((d) => (d > 0 ? d : 0));
  const downs = deltas.map((d) => (d < 0 ? -d : 0));
  const ema = (arr: number[], alpha: number) => {
    const out: number[] = [];
    let prev = arr[0] ?? 0;
    arr.forEach((v, i) => {
      prev = i === 0 ? v : alpha * v + (1 - alpha) * prev;
      out.push(prev);
    });
    return out;
  };
  const alpha = 1 / period;
  const rollUp = ema(ups, alpha);
  const rollDown = ema(downs, alpha);
  const rs = rollUp.map((u, i) => (rollDown[i] + 1e-9 === 0 ? 0 : u / (rollDown[i] + 1e-9)));
  return rs.map((x) => 100 - 100 / (1 + x));
}
