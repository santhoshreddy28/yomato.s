// Pure reward calculation — no UI, no storage.
// The amount is ALWAYS derived here from trusted inputs (cart subtotal, validated game result);
// no code path accepts a discount value from the UI. The same rules are mirrored in supabase-schema.sql
// (place_order) which is the authoritative implementation once the shared backend is connected.
export const MAX_ATTEMPTS = 5;
export const MAX_ARROWS = MAX_ATTEMPTS;   // kept for older imports
export const GAME_SECONDS = 45;
/** Share of the full discount earned by smashing the roach on swing 1..5 (index = swing number). Full = ₹10 per item; 0.8 → ₹8, 0.6 → ₹6, 0.4 → ₹4, 0.2 → ₹2. */
export const ROACH_TIERS = [0, 1, 0.8, 0.6, 0.4, 0.2];
export function discountRange(minDiscount = 4, maxDiscount = 9) { return [minDiscount, maxDiscount]; }

/** Each hit ring earns one arrow's share; the order total is the final cap. */
export function arrowRewardsForScores(ringScores = [], minDiscount = 4, maxDiscount = 9) {
  const min = Math.max(0, Math.floor(Number(minDiscount) || 0));
  const max = Math.max(min, Math.floor(Number(maxDiscount) || 0));
  const minPerArrow = min / MAX_ARROWS;
  const rangePerArrow = (max - min) / MAX_ARROWS;
  return Array.from({ length: MAX_ARROWS }, (_, i) => {
    const ring = Math.max(0, Math.min(5, Math.floor(Number(ringScores[i]) || 0)));
    return ring ? minPerArrow + rangePerArrow * (ring / 5) : 0;
  });
}

export function computeDiscount({ subtotal, accuracy = 0, ringScores, minDiscount = 4, maxDiscount = 9 }) {
  const earned = Array.isArray(ringScores) && ringScores.length
    ? Math.round(arrowRewardsForScores(ringScores, minDiscount, maxDiscount).reduce((sum, score) => sum + score, 0))
    : Math.round(Math.max(0, Math.floor(Number(minDiscount) || 0))
      + (Math.max(0, Math.floor(Number(maxDiscount) || 0)) - Math.max(0, Math.floor(Number(minDiscount) || 0))) * Math.max(0, Math.min(1, Number(accuracy) || 0)));
  return Math.max(0, Math.min(Number(subtotal) || 0, earned));
}

/** Plausibility check of a submitted game result. Anything implausible is treated as a miss (minimum tier). */
export function sanitizeResult({ hit, shots, playMs }) {
  const n = Number.isInteger(shots) ? shots : 0;
  const plausible = n >= 1 && n <= MAX_ATTEMPTS && playMs >= n * 300 && playMs <= (GAME_SECONDS + 10) * 1000;
  const killed = plausible && !!hit;
  return { hit: killed, bullseye: killed && n === 1, accuracy: killed ? ROACH_TIERS[n] : 0, ringScores: [], shots: plausible ? n : MAX_ATTEMPTS };
}
