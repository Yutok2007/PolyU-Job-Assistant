import { afterEach, describe, expect, it, vi } from "vitest";
import { crawlJobDetails, extractRenderedJobDetail, parseJobDetailHtml } from "../src/extractor/detailCrawler";
import type { JobPosting } from "../src/types";

describe("authenticated job detail parsing", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("extracts structured fields from a JobPosting detail page", () => {
    const detail = parseJobDetailHtml(`<html><body><script type="application/ld+json">${JSON.stringify({
      "@type": "JobPosting",
      title: "Embedded Systems Intern",
      description: "Build embedded control prototypes with Python and C++.",
      skills: ["Python", "C++"],
      educationRequirements: "Electrical Engineering",
      jobLocation: { address: { addressLocality: "Hong Kong" } },
      datePosted: "2027-07-01",
      validThrough: "2027-08-31",
      jobStartDate: "2027-09-15",
      jobEndDate: "2028-03-15",
      workHours: "Monday to Friday, 09:00–18:00",
      employmentDuration: "6 months",
      employmentType: "INTERN",
    })}</script></body></html>`);
    expect(detail).toMatchObject({
      requiredSkills: ["Python", "C++"],
      preferredMajors: ["Electrical Engineering"],
      location: "Hong Kong",
      internshipPeriod: "6 months",
      postingDate: "2027-07-01",
      closingDate: "2027-08-31",
      startDate: "2027-09-15",
      endDate: "2028-03-15",
      workingHours: "Monday to Friday, 09:00–18:00",
      categories: ["internship"],
    });
  });

  it("keeps labelled posting, closing, commencement, hours, and appointment fields separate", () => {
    const detail = parseJobDetailHtml(`<main><h1>Engineering Assistant</h1><p>
      Posting Date: 2027-07-01\n
      Closing Date: 2027-07-31\n
      Target Commencement Date: 2027-08-15\n
      Working Hours: 22 hours per week\n
      Appointment Period: one year\n
      Job Description: Support engineering projects and prepare technical reports.
    </p></main>`);

    expect(detail).toMatchObject({
      postingDate: "2027-07-01",
      closingDate: "2027-07-31",
      startDate: "2027-08-15",
      workingHours: "22 hours per week",
      internshipPeriod: "one year",
    });
  });

  it("rejects a sign-in page instead of treating it as job content", () => {
    expect(parseJobDetailHtml('<main><h1>Sign in to PolyU</h1><input type="password"></main>')).toBeNull();
  });

  it("rejects detail content whose title does not match the requested job", () => {
    const html = `<main><h1>Marketing Assistant</h1><h2>Job Description</h2><p>${"Retail promotion duties. ".repeat(8)}</p></main>`;
    expect(parseJobDetailHtml(html, "Electrical Engineering Assistant")).toBeNull();
  });

  it("marks an authenticated fetch as verified only after route and title checks", async () => {
    const job: JobPosting = {
      id: "polyu-4201", title: "Electrical Engineering Assistant", company: "Example Company",
      description: "Graduate Position", requiredSkills: [], preferredMajors: [], location: "", internshipPeriod: "",
      categories: ["graduate"], url: "https://jobboard-sao.polyu.edu.hk/job-posts?id=4201&t=j", source: "semantic-dom",
    };
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      url: job.url,
      headers: { get: () => null },
      text: async () => `<main><h1>Electrical Engineering Assistant</h1><h2>Job Description</h2><p>${"Support engineering design with Python and technical reporting. ".repeat(5)}</p></main>`,
    })));

    const result = await crawlJobDetails([job]);

    expect(result.verifiedIds).toEqual([job.id]);
    expect(result.failedIds).toEqual([]);
    expect(result.jobs[0]).toMatchObject({ detailCrawlStatus: "verified", detailCrawlSource: "authenticated-fetch" });
  });

  it("uses the rendered detail pane for the currently selected numeric job id", () => {
    window.history.pushState({}, "", "/job-posts?id=4173&t=j");
    document.body.innerHTML = `
      <aside><h3>Part-time Community Health Assistant 兼職社區健康助理</h3></aside>
      <section><h2>Part-time Community Health Assistant 兼職社區健康助理</h2>
        <p>Part-time Position</p><h3>Job Description</h3>
        <p>Working Hours: 每週工作22小時。Appointment Period: one year. Community health support.</p>
      </section>`;
    const job: JobPosting = {
      id: "polyu-4173", title: "Part-time Community Health Assistant 兼職社區健康助理",
      company: "Hong Kong Sheng Kung Hui Welfare Council Limited", description: "Part-time Position",
      requiredSkills: [], preferredMajors: [], location: "Hong Kong", internshipPeriod: "",
      categories: ["part-time"], url: "https://jobboard-sao.polyu.edu.hk/job-posts?id=4173&t=j", source: "semantic-dom",
    };

    const detail = extractRenderedJobDetail(job);

    expect(detail?.description).toContain("Working Hours");
    expect(detail?.categories).toEqual(["part-time"]);
    window.history.pushState({}, "", "/jobs");
  });
});
