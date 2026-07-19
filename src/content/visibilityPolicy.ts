export function shouldApplyBoardFiltering(
  collectionStarted: boolean,
  filteringEnabled: boolean,
  categoryFilterCount: number,
  excludedCategoryCount: number,
): boolean {
  return collectionStarted && (filteringEnabled || categoryFilterCount > 0 || excludedCategoryCount > 0);
}
