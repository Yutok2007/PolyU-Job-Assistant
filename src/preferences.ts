export function normalizeCollectionLimit(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(200, Math.max(1, Math.round(parsed))) : 100;
}

export function normalizeDetailAnalysisLimit(value: unknown, collectionLimit = 100): number {
  const parsed = typeof value === "number" ? value : Number(value);
  const normalizedCollectionLimit = normalizeCollectionLimit(collectionLimit);
  return Number.isFinite(parsed)
    ? Math.min(normalizedCollectionLimit, Math.max(1, Math.round(parsed)))
    : Math.min(40, normalizedCollectionLimit);
}
