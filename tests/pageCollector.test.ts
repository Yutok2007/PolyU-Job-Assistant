import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectJobsAcrossPages, findNextPageControl } from "../src/extractor/pageCollector";
import { normalizeCollectionLimit, normalizeDetailAnalysisLimit } from "../src/preferences";

type CardFixture = number | { id: number; label: string };

function cards(fixtures: CardFixture[], next = true): string {
  return `<section aria-label="Result">${fixtures.map((fixture) => {
    const { id, label } = typeof fixture === "number" ? { id: fixture, label: "Graduate Position" } : fixture;
    return `
    <a href="/job-posts?id=${id}&t=j">
      <article><h3>Graduate Engineer ${id}</h3><p>Company ${id}</p><span>${label}</span></article>
    </a>`;
  }).join("")}</section>
    <nav aria-label="Pagination"><button type="button" aria-label="Next page" ${next ? "" : "disabled"}>›</button></nav>`;
}

describe("multi-page job collection", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    window.history.pushState({}, "", "/job-posts?id=4173&t=j");
  });

  it("turns verified result pages, deduplicates numeric ids, and stops at the requested amount", async () => {
    document.body.innerHTML = cards([4173, 4172]);
    const next = findNextPageControl();
    expect(next).not.toBeNull();
    next?.addEventListener("click", () => {
      window.setTimeout(() => { document.body.innerHTML = cards([4172, 4171], false); }, 0);
    });
    const progress = vi.fn();

    const result = await collectJobsAcrossPages(3, {
      onProgress: progress,
      pageChangeTimeoutMs: 500,
      pollIntervalMs: 10,
    });

    expect(result.reachedTarget).toBe(true);
    expect(result).toMatchObject({ complete: true, stopReason: "target" });
    expect(result.pagesVisited).toBe(2);
    expect(result.jobs.map((job) => job.id)).toEqual(["polyu-4173", "polyu-4172", "polyu-4171"]);
    expect(progress).toHaveBeenLastCalledWith({ collected: 3, excluded: 0, target: 3, pagesVisited: 2 });
  });

  it("returns the verified partial result when there is no next page", async () => {
    document.body.innerHTML = cards([4201, 4200], false);
    const result = await collectJobsAcrossPages(50, { pageChangeTimeoutMs: 50, pollIntervalMs: 5 });
    expect(result).toMatchObject({ collected: 2, excluded: 0, target: 50, reachedTarget: false, complete: true, stopReason: "no-next", pagesVisited: 1 });
  });

  it("waits for an asynchronously rendered initial job list", async () => {
    document.body.innerHTML = "<main>Loading jobs…</main>";
    window.setTimeout(() => { document.body.innerHTML = cards([4201, 4200], false); }, 20);

    const result = await collectJobsAcrossPages(50, {
      initialLoadTimeoutMs: 500,
      pageChangeTimeoutMs: 50,
      pollIntervalMs: 5,
    });

    expect(result).toMatchObject({
      collected: 2,
      complete: true,
      stopReason: "no-next",
      pagesVisited: 1,
    });
  });

  it("reports no-jobs only after the bounded initial wait expires", async () => {
    document.body.innerHTML = "<main>Loading jobs…</main>";
    const startedAt = Date.now();

    const result = await collectJobsAcrossPages(20, {
      initialLoadTimeoutMs: 25,
      pollIntervalMs: 5,
    });

    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(20);
    expect(result).toMatchObject({
      collected: 0,
      complete: false,
      stopReason: "no-jobs",
      pagesVisited: 0,
    });
  });

  it("reads every card tag and ignores the first selected job when filtering target categories", async () => {
    document.body.innerHTML = cards([
      { id: 4173, label: "Graduate Position" },
      { id: 4172, label: "Internship Position" },
    ]);
    findNextPageControl()?.addEventListener("click", () => {
      window.setTimeout(() => {
        document.body.innerHTML = cards([
          { id: 4171, label: "Part-time Position" },
          { id: 4170, label: "Internship Position" },
        ], false);
      }, 0);
    });

    const result = await collectJobsAcrossPages(2, {
      allowedCategories: ["internship"],
      pageChangeTimeoutMs: 500,
      pollIntervalMs: 10,
    });

    expect(result.jobs.map((job) => job.id)).toEqual(["polyu-4172", "polyu-4170"]);
    expect(result).toMatchObject({ collected: 2, excluded: 2, reachedTarget: true, pagesVisited: 2 });
  });

  it("normalizes presets and custom limits to a safe range", () => {
    expect(normalizeCollectionLimit(20)).toBe(20);
    expect(normalizeCollectionLimit("100")).toBe(100);
    expect(normalizeCollectionLimit(999)).toBe(200);
    expect(normalizeCollectionLimit("invalid")).toBe(100);
    expect(normalizeDetailAnalysisLimit(undefined, 100)).toBe(40);
    expect(normalizeDetailAnalysisLimit(60, 50)).toBe(50);
  });
});
