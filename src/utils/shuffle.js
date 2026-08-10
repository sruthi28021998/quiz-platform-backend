// A seeded, deterministic shuffle. Given the same array + seed string, it always
// produces the same order - which lets us "randomize" per-attempt question selection
// and option order without storing the chosen order in the database. The seed is
// derived from the attempt's own id (and optionally a question id), so:
//   - the same attempt always sees the same questions/options, even across refreshes
//   - two different attempts (different ids) almost always see a different subset/order

function seedFromString(str) {
  let seed = 0;
  for (let i = 0; i < str.length; i++) {
    seed = (Math.imul(31, seed) + str.charCodeAt(i)) | 0;
  }
  return seed >>> 0;
}

// mulberry32 PRNG - small, fast, deterministic given a numeric seed
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(array, seedStr) {
  const random = mulberry32(seedFromString(seedStr));
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

module.exports = { seededShuffle };