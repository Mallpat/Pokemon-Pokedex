/**
 * Small, dependency-free helpers shared across modules.
 */

/** Delays invoking `fn` until `delay` ms have passed since the last call. */
export function debounce(fn, delay = 200) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delay);
  };
}

/** Formats a National Dex id as "#025". */
export function padId(id) {
  return `#${String(id).padStart(3, "0")}`;
}

/** PokéAPI reports height in decimeters. */
export function formatMeters(decimeters) {
  return `${(decimeters / 10).toFixed(1)} m`;
}

/** PokéAPI reports weight in hectograms. */
export function formatKg(hectograms) {
  return `${(hectograms / 10).toFixed(1)} kg`;
}

/** "fire-punch" -> "Fire Punch" */
export function titleCase(str) {
  return str
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Pulls the numeric id out of a PokéAPI resource URL, e.g.
 * "https://pokeapi.co/api/v2/pokemon-species/25/" -> 25
 */
export function idFromResourceUrl(url) {
  const match = url.match(/\/(\d+)\/?$/);
  return match ? Number(match[1]) : null;
}

/** Basic Levenshtein distance, used to rank autocomplete suggestions. */
export function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) =>
    Array(b.length + 1).fill(0).map((_, j) => (i === 0 ? j : 0))
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}
