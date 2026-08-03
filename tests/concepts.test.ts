import { describe, expect, it } from "vitest";
import {
  aliasesForConcept,
  canonicalizeTerms,
  compareConceptTerms,
  conceptSimilarity,
  expandConceptAliases,
  findConcepts,
} from "../src/analysis/concepts";

describe("cross-language semantic concepts", () => {
  it.each([
    "电机工程",
    "電機工程",
    "电气工程",
    "電氣工程",
    "Electrical Engineering",
    "EE",
  ])("maps %s to the same electrical-engineering concept", (term) => {
    expect(findConcepts(term, ["major"]).map((match) => match.conceptId))
      .toContain("electrical-engineering");
    expect(conceptSimilarity(term, "Electrical Engineering", ["major"])).toBe(1);
  });

  it("maps a combined Electrical and Electronic programme to both concepts", () => {
    const ids = findConcepts("BEng in Electrical and Electronic Engineering", ["major"])
      .map((match) => match.conceptId);
    expect(ids).toEqual(expect.arrayContaining(["electrical-engineering", "electronic-engineering"]));
  });

  it("keeps adjacent engineering disciplines related but not exact", () => {
    for (const adjacent of ["Electronic Engineering", "自動化", "機電工程"]) {
      const comparison = compareConceptTerms("Electrical Engineering", adjacent, ["major"]);
      expect(comparison.relationship).toBe("related");
      expect(comparison.similarity).toBeGreaterThan(0.7);
      expect(comparison.similarity).toBeLessThan(1);
    }
  });

  it.each([
    ["机器学习", "Machine Learning", "machine-learning"],
    ["機器學習", "ML", "machine-learning"],
    ["人工智慧", "Artificial Intelligence", "artificial-intelligence"],
    ["嵌入式系統", "Embedded Systems", "embedded-systems"],
    ["電路設計", "Circuit Design", "circuit-design"],
  ])("matches %s and %s as %s", (left, right, expectedId) => {
    expect(conceptSimilarity(left, right, ["skill"])).toBe(1);
    expect(findConcepts(left, ["skill"]).map((match) => match.conceptId)).toContain(expectedId);
  });

  it("recognizes equivalent job families across languages", () => {
    expect(conceptSimilarity("電氣工程師", "Electrical Engineer", ["job-family"])).toBe(1);
    expect(conceptSimilarity("前端工程師", "Frontend Developer", ["job-family"])).toBe(1);
    expect(conceptSimilarity("機器學習工程師", "ML Engineer", ["job-family"])).toBe(1);
  });

  it("connects a major or skill to its corresponding job family", () => {
    expect(conceptSimilarity("Electrical Engineering", "電機工程師")).toBe(1);
    expect(conceptSimilarity("Embedded Systems", "嵌入式工程師")).toBe(1);
  });

  it("does not confuse Java with JavaScript", () => {
    expect(findConcepts("JavaScript", ["skill"]).map((match) => match.conceptId)).toEqual(["javascript"]);
    expect(findConcepts("Java", ["skill"]).map((match) => match.conceptId)).toEqual(["java"]);
    expect(conceptSimilarity("Java", "JavaScript", ["skill"])).toBe(0);
  });

  it("does not confuse C with C++ or C#", () => {
    expect(findConcepts("C++", ["skill"]).map((match) => match.conceptId)).toEqual(["cpp"]);
    expect(findConcepts("C#", ["skill"]).map((match) => match.conceptId)).toEqual(["csharp"]);
    expect(findConcepts("C", ["skill"]).map((match) => match.conceptId)).toEqual(["c"]);
    expect(conceptSimilarity("C", "C++", ["skill"])).toBe(0);
    expect(conceptSimilarity("C", "C#", ["skill"])).toBe(0);
  });

  it("deduplicates concepts while retaining source evidence", () => {
    const canonical = canonicalizeTerms(["ML", "機器學習", "Embedded Systems"], ["skill"]);
    expect(canonical.find((item) => item.conceptId === "machine-learning")?.sourceTerms)
      .toEqual(["ML", "機器學習"]);
    expect(canonical.find((item) => item.conceptId === "embedded-systems")?.sourceTerms)
      .toEqual(["Embedded Systems"]);
  });

  it("can expand a recognized term for local recall without losing its source", () => {
    const expanded = expandConceptAliases("機器學習", ["skill"]);
    expect(expanded[0]).toBe("機器學習");
    expect(expanded).toEqual(expect.arrayContaining(["machine learning", "ml", "机器学习"]));
    expect(aliasesForConcept("missing-concept")).toEqual([]);
  });
});
