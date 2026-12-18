// A full thumbstick or thumb movement gives 25% more steering than a key.
export const maxTurn = 1.25;

export function touchTurn(x: number, width: number) {
  // Use the outer thirds, limiting thumb travel on wide screens. Reach
  // full lock a little before the bezel to leave room for system gestures.
  const edge = Math.min(x, width - x);
  const full = Math.min(0.06 * width, 48);
  const neutral = Math.min(width / 3, full + 168);
  if (width <= 0 || edge >= neutral) return 0;
  const amount = Math.min(1, (neutral - edge) / (neutral - full));
  return (x < width / 2 ? -1 : 1) * amount * maxTurn;
}
