// Keep the course independent of random draws for geometry and audio. A
// fixed seed also lets us reproduce a particular run in the course tests.
export function seededRandom(seed = Math.random() * 0x100000000) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}
