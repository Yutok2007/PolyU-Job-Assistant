export type ConceptKind = "major" | "skill" | "job-family";

export interface ConceptDefinition {
  id: string;
  kind: ConceptKind;
  aliases: readonly string[];
}

export interface ConceptMatch {
  conceptId: string;
  kind: ConceptKind;
  source: string;
  matchedAlias: string;
}

export interface CanonicalConcept {
  conceptId: string;
  kind: ConceptKind;
  sourceTerms: string[];
  matchedAliases: string[];
}

export type ConceptRelationship = "exact" | "related" | "none";

export interface ConceptComparison {
  similarity: number;
  relationship: ConceptRelationship;
  leftConceptId?: string;
  rightConceptId?: string;
  leftMatches: ConceptMatch[];
  rightMatches: ConceptMatch[];
}

interface ConceptRelation {
  left: string;
  right: string;
  similarity: number;
}

/**
 * A deliberately compact, local-first vocabulary for common PolyU job matching.
 * Aliases in the same entry are equivalent. Adjacent disciplines are connected
 * separately below so that, for example, electronics is related to electrical
 * engineering without being treated as the same major.
 */
export const CONCEPT_CATALOG: readonly ConceptDefinition[] = [
  {
    id: "electrical-engineering",
    kind: "major",
    aliases: [
      "electrical engineering", "electric engineering", "electrical eng", "ee",
      "electrical and electronic engineering", "electrical & electronic engineering", "eee",
      "电气工程", "電氣工程", "电机工程", "電機工程",
      "电气工程及其自动化", "電氣工程及其自動化",
      "电机及电子工程", "電機及電子工程",
    ],
  },
  {
    id: "electronic-engineering",
    kind: "major",
    aliases: [
      "electronic engineering", "electronics engineering", "electronics eng",
      "electrical and electronic engineering", "electrical & electronic engineering", "eee",
      "电子工程", "電子工程", "电子信息工程", "電子資訊工程", "電子信息工程",
      "电机及电子工程", "電機及電子工程",
    ],
  },
  {
    id: "automation-control-engineering",
    kind: "major",
    aliases: [
      "automation engineering", "control engineering", "automation and control",
      "automatic control", "自动化", "自動化", "自动控制", "自動控制", "控制工程",
    ],
  },
  {
    id: "mechatronics-engineering",
    kind: "major",
    aliases: [
      "mechatronics", "mechatronic engineering", "mechatronics engineering",
      "机电工程", "機電工程", "机械电子工程", "機械電子工程", "機電一體化", "机电一体化",
    ],
  },
  {
    id: "computer-science",
    kind: "major",
    aliases: ["computer science", "computing", "cs", "计算机科学", "計算機科學", "電腦科學", "电脑科学"],
  },
  {
    id: "computer-engineering",
    kind: "major",
    aliases: ["computer engineering", "计算机工程", "計算機工程", "電腦工程", "电脑工程"],
  },
  {
    id: "software-engineering",
    kind: "major",
    aliases: ["software engineering", "软件工程", "軟件工程", "軟體工程"],
  },
  {
    id: "mechanical-engineering",
    kind: "major",
    aliases: ["mechanical engineering", "mechanical eng", "机械工程", "機械工程"],
  },
  {
    id: "data-science",
    kind: "major",
    aliases: ["data science", "data analytics", "数据科学", "數據科學", "資料科學", "数据分析学", "數據分析學"],
  },

  { id: "python", kind: "skill", aliases: ["python"] },
  { id: "java", kind: "skill", aliases: ["java"] },
  { id: "javascript", kind: "skill", aliases: ["javascript", "java script", "js"] },
  { id: "typescript", kind: "skill", aliases: ["typescript", "type script", "ts"] },
  { id: "c", kind: "skill", aliases: ["c language", "c programming", "c语言", "c語言", "c"] },
  { id: "cpp", kind: "skill", aliases: ["c++", "cpp", "c plus plus"] },
  { id: "csharp", kind: "skill", aliases: ["c#", "c sharp"] },
  {
    id: "machine-learning",
    kind: "skill",
    aliases: ["machine learning", "machine-learning", "ml", "机器学习", "機器學習"],
  },
  {
    id: "artificial-intelligence",
    kind: "skill",
    aliases: ["artificial intelligence", "ai", "人工智能", "人工智慧"],
  },
  {
    id: "deep-learning",
    kind: "skill",
    aliases: ["deep learning", "dl", "深度学习", "深度學習"],
  },
  {
    id: "embedded-systems",
    kind: "skill",
    aliases: [
      "embedded system", "embedded systems", "embedded development", "embedded software",
      "嵌入式", "嵌入式系统", "嵌入式系統", "嵌入式开发", "嵌入式開發",
    ],
  },
  {
    id: "circuit-design",
    kind: "skill",
    aliases: [
      "circuit design", "circuit analysis", "electronic circuit", "electrical circuit",
      "电路设计", "電路設計", "电路分析", "電路分析", "电路", "電路",
    ],
  },
  {
    id: "control-systems",
    kind: "skill",
    aliases: ["control system", "control systems", "control theory", "控制系统", "控制系統", "控制理论", "控制理論"],
  },
  { id: "plc", kind: "skill", aliases: ["programmable logic controller", "plc", "可编程逻辑控制器", "可程式邏輯控制器"] },
  {
    id: "robotics",
    kind: "skill",
    aliases: ["robotics", "robotic system", "robot", "机器人", "機器人", "机器人技术", "機器人技術"],
  },
  {
    id: "data-analysis",
    kind: "skill",
    aliases: ["data analysis", "data analytics", "数据分析", "數據分析", "資料分析"],
  },
  {
    id: "power-systems",
    kind: "skill",
    aliases: ["power system", "power systems", "electrical power system", "电力系统", "電力系統"],
  },
  {
    id: "power-electronics",
    kind: "skill",
    aliases: ["power electronics", "电力电子", "電力電子"],
  },

  {
    id: "electrical-engineering-job",
    kind: "job-family",
    aliases: [
      "electrical engineer", "electrical engineering assistant", "graduate electrical engineer",
      "电气工程师", "電氣工程師", "电机工程师", "電機工程師", "助理电气工程师", "助理電氣工程師",
    ],
  },
  {
    id: "electronics-engineering-job",
    kind: "job-family",
    aliases: ["electronics engineer", "electronic engineer", "电子工程师", "電子工程師"],
  },
  {
    id: "automation-control-job",
    kind: "job-family",
    aliases: ["automation engineer", "control engineer", "自动化工程师", "自動化工程師", "控制工程师", "控制工程師"],
  },
  {
    id: "mechatronics-job",
    kind: "job-family",
    aliases: ["mechatronics engineer", "mechatronic engineer", "机电工程师", "機電工程師"],
  },
  {
    id: "robotics-job",
    kind: "job-family",
    aliases: ["robotics engineer", "robot engineer", "机器人工程师", "機器人工程師"],
  },
  {
    id: "software-engineering-job",
    kind: "job-family",
    aliases: ["software engineer", "software developer", "软件工程师", "軟件工程師", "軟體工程師", "软件开发", "軟件開發"],
  },
  {
    id: "frontend-development-job",
    kind: "job-family",
    aliases: ["frontend engineer", "front end engineer", "frontend developer", "front end developer", "前端工程师", "前端工程師", "前端开发", "前端開發"],
  },
  {
    id: "ai-ml-job",
    kind: "job-family",
    aliases: [
      "ai engineer", "artificial intelligence engineer", "machine learning engineer", "ml engineer",
      "人工智能工程师", "人工智能工程師", "机器学习工程师", "機器學習工程師",
    ],
  },
  {
    id: "embedded-engineering-job",
    kind: "job-family",
    aliases: ["embedded engineer", "embedded software engineer", "嵌入式工程师", "嵌入式工程師"],
  },
  {
    id: "data-analysis-job",
    kind: "job-family",
    aliases: ["data analyst", "data analytics intern", "数据分析师", "數據分析師", "資料分析師"],
  },
] as const;

const CONCEPT_RELATIONS: readonly ConceptRelation[] = [
  { left: "electrical-engineering", right: "electronic-engineering", similarity: 0.86 },
  { left: "electrical-engineering", right: "automation-control-engineering", similarity: 0.8 },
  { left: "electrical-engineering", right: "mechatronics-engineering", similarity: 0.74 },
  { left: "electronic-engineering", right: "automation-control-engineering", similarity: 0.72 },
  { left: "electronic-engineering", right: "mechatronics-engineering", similarity: 0.78 },
  { left: "automation-control-engineering", right: "mechatronics-engineering", similarity: 0.86 },
  { left: "computer-science", right: "computer-engineering", similarity: 0.82 },
  { left: "computer-science", right: "software-engineering", similarity: 0.9 },
  { left: "computer-engineering", right: "software-engineering", similarity: 0.82 },
  { left: "machine-learning", right: "artificial-intelligence", similarity: 0.9 },
  { left: "machine-learning", right: "deep-learning", similarity: 0.92 },
  { left: "artificial-intelligence", right: "deep-learning", similarity: 0.86 },
  { left: "embedded-systems", right: "circuit-design", similarity: 0.72 },
  { left: "control-systems", right: "plc", similarity: 0.78 },
  { left: "control-systems", right: "robotics", similarity: 0.8 },
  { left: "electrical-engineering", right: "electrical-engineering-job", similarity: 1 },
  { left: "electronic-engineering", right: "electronics-engineering-job", similarity: 1 },
  { left: "automation-control-engineering", right: "automation-control-job", similarity: 1 },
  { left: "mechatronics-engineering", right: "mechatronics-job", similarity: 1 },
  { left: "software-engineering", right: "software-engineering-job", similarity: 1 },
  { left: "computer-science", right: "software-engineering-job", similarity: 0.88 },
  { left: "robotics", right: "robotics-job", similarity: 1 },
  { left: "machine-learning", right: "ai-ml-job", similarity: 0.95 },
  { left: "artificial-intelligence", right: "ai-ml-job", similarity: 0.95 },
  { left: "embedded-systems", right: "embedded-engineering-job", similarity: 1 },
  { left: "data-analysis", right: "data-analysis-job", similarity: 1 },
] as const;

const CONCEPTS_BY_ID = new Map(CONCEPT_CATALOG.map((concept) => [concept.id, concept]));
const RELATION_BY_PAIR = new Map<string, number>();

for (const relation of CONCEPT_RELATIONS) {
  RELATION_BY_PAIR.set(`${relation.left}\u0000${relation.right}`, relation.similarity);
  RELATION_BY_PAIR.set(`${relation.right}\u0000${relation.left}`, relation.similarity);
}

export function normalizeConceptText(value: string): string {
  return value
    .toLocaleLowerCase()
    .normalize("NFKC")
    .replace(/&/g, " and ")
    .replace(/[\u2010-\u2015_/\\|,;:()\[\]{}]+/g, " ")
    .replace(/[^\p{L}\p{N}+#.\s-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsAlias(normalizedSource: string, rawAlias: string): boolean {
  const alias = normalizeConceptText(rawAlias);
  if (!alias) return false;
  if (/\p{Script=Han}/u.test(alias)) return normalizedSource.includes(alias);

  const flexibleAlias = escapeRegExp(alias).replace(/\\ /g, "\\s+");
  // + and # are token characters here. This prevents C from matching C++/C#,
  // while the ordinary Unicode boundary prevents Java from matching JavaScript.
  return new RegExp(`(?:^|[^\\p{L}\\p{N}+#])${flexibleAlias}(?=$|[^\\p{L}\\p{N}+#])`, "u")
    .test(normalizedSource);
}

export function conceptTextContainsTerm(value: string, term: string): boolean {
  return containsAlias(normalizeConceptText(value), term);
}

function allowedKinds(kinds?: readonly ConceptKind[]): ReadonlySet<ConceptKind> | undefined {
  return kinds?.length ? new Set(kinds) : undefined;
}

export function findConcepts(value: string, kinds?: readonly ConceptKind[]): ConceptMatch[] {
  const source = value.trim();
  const normalizedSource = normalizeConceptText(source);
  if (!normalizedSource) return [];
  const allowed = allowedKinds(kinds);
  const matches: ConceptMatch[] = [];

  for (const concept of CONCEPT_CATALOG) {
    if (allowed && !allowed.has(concept.kind)) continue;
    const aliases = [...concept.aliases].sort(
      (left, right) => normalizeConceptText(right).length - normalizeConceptText(left).length,
    );
    const matchedAlias = aliases.find((alias) => containsAlias(normalizedSource, alias));
    if (matchedAlias) matches.push({ conceptId: concept.id, kind: concept.kind, source, matchedAlias });
  }
  return matches;
}

export function canonicalizeTerms(
  values: readonly string[],
  kinds?: readonly ConceptKind[],
): CanonicalConcept[] {
  const grouped = new Map<string, CanonicalConcept>();
  for (const value of values) {
    for (const match of findConcepts(value, kinds)) {
      const current = grouped.get(match.conceptId) ?? {
        conceptId: match.conceptId,
        kind: match.kind,
        sourceTerms: [],
        matchedAliases: [],
      };
      if (!current.sourceTerms.includes(match.source)) current.sourceTerms.push(match.source);
      if (!current.matchedAliases.includes(match.matchedAlias)) current.matchedAliases.push(match.matchedAlias);
      grouped.set(match.conceptId, current);
    }
  }
  return [...grouped.values()];
}

export function conceptRelationSimilarity(leftConceptId: string, rightConceptId: string): number {
  if (!CONCEPTS_BY_ID.has(leftConceptId) || !CONCEPTS_BY_ID.has(rightConceptId)) return 0;
  if (leftConceptId === rightConceptId) return 1;
  return RELATION_BY_PAIR.get(`${leftConceptId}\u0000${rightConceptId}`) ?? 0;
}

function asTerms(value: string | readonly string[]): readonly string[] {
  return typeof value === "string" ? [value] : value;
}

export function compareConceptTerms(
  left: string | readonly string[],
  right: string | readonly string[],
  kinds?: readonly ConceptKind[],
): ConceptComparison {
  const leftMatches = asTerms(left).flatMap((term) => findConcepts(term, kinds));
  const rightMatches = asTerms(right).flatMap((term) => findConcepts(term, kinds));
  let similarity = 0;
  let leftConceptId: string | undefined;
  let rightConceptId: string | undefined;

  for (const leftMatch of leftMatches) {
    for (const rightMatch of rightMatches) {
      const candidate = conceptRelationSimilarity(leftMatch.conceptId, rightMatch.conceptId);
      if (candidate > similarity) {
        similarity = candidate;
        leftConceptId = leftMatch.conceptId;
        rightConceptId = rightMatch.conceptId;
      }
    }
  }

  return {
    similarity,
    relationship: similarity === 1 ? "exact" : similarity > 0 ? "related" : "none",
    leftConceptId,
    rightConceptId,
    leftMatches,
    rightMatches,
  };
}

/** Returns a 0..1 semantic similarity; 1 means the same canonical concept. */
export function conceptSimilarity(
  left: string | readonly string[],
  right: string | readonly string[],
  kinds?: readonly ConceptKind[],
): number {
  return compareConceptTerms(left, right, kinds).similarity;
}

export function aliasesForConcept(conceptId: string): readonly string[] {
  return CONCEPTS_BY_ID.get(conceptId)?.aliases ?? [];
}

export function expandConceptAliases(
  values: string | readonly string[],
  kinds?: readonly ConceptKind[],
): string[] {
  const terms = asTerms(values).map((value) => value.trim()).filter(Boolean);
  const expanded = [...terms];
  const seen = new Set(terms.map(normalizeConceptText));
  for (const { conceptId } of canonicalizeTerms(terms, kinds)) {
    for (const alias of aliasesForConcept(conceptId)) {
      const normalized = normalizeConceptText(alias);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      expanded.push(alias);
    }
  }
  return expanded;
}
