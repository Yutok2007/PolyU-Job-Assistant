import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { extractProfileLocally, mergeProfileExtraction } from "../src/analysis/cvProfile";
import { DEFAULT_PROFILE, type Language } from "../src/types";

const FIXTURE_ROOT = resolve(process.cwd(), "test-fixtures/cvs-v1.1.0");

const cases: Array<{
  file: string;
  language: Language;
  faculty: string;
  department: string;
  major: string;
}> = [
  {
    file: "01_en_eee_electrical_engineering.md",
    language: "en",
    faculty: "Faculty of Engineering",
    department: "Department of Electrical and Electronic Engineering",
    major: "Electrical Engineering",
  },
  {
    file: "02_zh_cn_dsai_data_science.md",
    language: "zh-CN",
    faculty: "计算机及数学科学学院",
    department: "数据科学及人工智能学系",
    major: "数据科学及分析",
  },
  {
    file: "03_zh_tw_lms_supply_chain.md",
    language: "zh-TW",
    faculty: "工商管理學院",
    department: "物流及航運學系",
    major: "供應鏈管理及分析",
  },
  {
    file: "04_mixed_cee_environmental_engineering.md",
    language: "zh-TW",
    faculty: "建設及環境學院",
    department: "土木及環境工程學系",
    major: "環境工程及可持續發展學",
  },
  {
    file: "05_en_rs_occupational_therapy.md",
    language: "en",
    faculty: "Faculty of Health and Social Sciences",
    department: "Department of Rehabilitation Sciences",
    major: "Occupational Therapy",
  },
  {
    file: "06_zh_tw_sd_interaction_design.md",
    language: "zh-TW",
    faculty: "設計學院",
    department: "設計學院",
    major: "交互設計",
  },
  {
    file: "07_zh_cn_chem_chemical_technology.md",
    language: "zh-CN",
    faculty: "理学院",
    department: "化学系",
    major: "化学科技",
  },
];

describe("synthetic multilingual CV fixtures", () => {
  for (const testCase of cases) {
    it(`extracts ${testCase.file} into its own official academic fields`, () => {
      const text = readFileSync(resolve(FIXTURE_ROOT, testCase.file), "utf8");
      expect(extractProfileLocally(text, testCase.language)).toMatchObject({
        faculty: testCase.faculty,
        department: testCase.department,
        major: testCase.major,
      });
    });
  }

  it("lets a newly selected CV replace the previous CV's academic fields", () => {
    const text = readFileSync(resolve(FIXTURE_ROOT, "02_zh_cn_dsai_data_science.md"), "utf8");
    const extraction = extractProfileLocally(text, "zh-CN");
    const previous = {
      ...DEFAULT_PROFILE,
      faculty: "工程学院",
      department: "电机及电子工程学系",
      major: "电机工程学",
    };

    expect(mergeProfileExtraction(previous, extraction, true)).toMatchObject({
      faculty: "计算机及数学科学学院",
      department: "数据科学及人工智能学系",
      major: "数据科学及分析",
    });
  });
});
