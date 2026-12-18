// A key turns at 1. Keep the original analogue response for ordinary turns
// and blend in the extra steering only near the limit of each control.
const normalTurn = 1.25;
export const maxTurn = 1.5;

export function turnStrength(amount: number, extra: number) {
  const boost = Math.max(0, Math.min(1, extra));
  return Math.min(1, amount) * normalTurn + boost * (maxTurn - normalTurn);
}

export function touchTurn(x: number, width: number) {
  // Use the outer thirds, limiting thumb travel on wide screens.
  const edge = Math.min(x, width - x);
  const outerBand = Math.min(0.06 * width, 48);
  const neutral = Math.min(width / 3, outerBand + 168);
  if (width <= 0 || edge >= neutral) return 0;
  const amount = (neutral - edge) / (neutral - outerBand);
  // Reach full lock halfway across the band, clear of the bezel.
  const extra = (outerBand - edge) / (outerBand / 2);
  return (x < width / 2 ? -1 : 1) * turnStrength(amount, extra);
}
