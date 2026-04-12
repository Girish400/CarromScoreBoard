/** Parse score text safely; returns 0 on NaN / null / undefined. */
export function safeInt(value) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : 0;
}
