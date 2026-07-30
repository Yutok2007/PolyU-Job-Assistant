import { describe, expect, it } from "vitest";
import { polyuApplyByEmailUrl } from "../src/polyuJobUrls";

describe("PolyU job action URLs", () => {
  it("builds the authenticated email-application page from a numeric detail ID", () => {
    expect(polyuApplyByEmailUrl(
      "https://jobboard-sao.polyu.edu.hk/job-posts?id=4445&t=j",
    )).toBe("https://jobboard-sao.polyu.edu.hk/job-posts/4445/apply-by-email");
  });

  it("also handles a same-origin relative job URL", () => {
    expect(polyuApplyByEmailUrl("/job-posts?id=4201"))
      .toBe("https://jobboard-sao.polyu.edu.hk/job-posts/4201/apply-by-email");
  });

  it("fails closed for another host, another path, or a non-numeric ID", () => {
    expect(polyuApplyByEmailUrl("https://example.com/job-posts?id=4445")).toBeUndefined();
    expect(polyuApplyByEmailUrl("https://jobboard-sao.polyu.edu.hk/jobs?id=4445")).toBeUndefined();
    expect(polyuApplyByEmailUrl("https://jobboard-sao.polyu.edu.hk/job-posts?id=44x45")).toBeUndefined();
  });
});
