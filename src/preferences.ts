export function normalizeCollectionLimit(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(200, Math.max(1, Math.round(parsed))) : 50;
}
