import { beforeEach, describe, expect, it } from "vitest";
import { applyJobVisibility, extractJobs, restoreJobVisibility } from "../src/extractor";

describe("job extractor", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("prefers valid JobPosting structured data", () => {
    document.body.innerHTML = `<script type="application/ld+json">${JSON.stringify({
      "@type": "JobPosting",
      title: "Control Systems Intern",
      description: "Work on industrial control systems.",
      hiringOrganization: { name: "Example Engineering" },
      jobLocation: { address: { addressLocality: "Hong Kong" } },
      skills: "MATLAB, Python",
      url: "/jobs/42",
    })}</script>`;
    const jobs = extractJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ title: "Control Systems Intern", company: "Example Engineering", source: "json-ld" });
  });

  it("does not expose an expired structured job to ranking or detail crawling", () => {
    document.body.innerHTML = `<script type="application/ld+json">${JSON.stringify({
      "@type": "JobPosting",
      title: "Expired Graduate Role",
      description: "This historical role is no longer active.",
      hiringOrganization: { name: "Example Engineering" },
      validThrough: "2020-01-01",
      url: "/jobs/40",
    })}</script>`;

    expect(extractJobs()).toEqual([]);
  });

  it("extracts a semantic job card but ignores unrelated links", () => {
    document.body.innerHTML = `
      <ul><li><h3>AI Engineering Intern</h3><a aria-label="AI Engineering Intern" href="/jobs/77">View job</a><p>Company: Future Systems<br>Location: Hong Kong<br>Skills: Python, PyTorch<br>Internship Position</p></li></ul>
      <a href="/privacy">Privacy</a>`;
    const jobs = extractJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].title).toBe("AI Engineering Intern");
    expect(jobs[0].description).toContain("Future Systems");
    expect(jobs[0].categories).toEqual(["internship"]);
  });

  it("keeps a DOM binding when structured data enriches the same job", () => {
    document.body.innerHTML = `
      <script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "AI Engineering Intern", description: "Structured description", url: "/jobs/77" })}</script>
      <ul><li id="job-card"><h3>AI Engineering Intern</h3><a href="/jobs/77">View job</a><p>Company: Future Systems with detailed role information</p></li></ul>`;
    const jobs = extractJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].description).toBe("Structured description");
    applyJobVisibility(new Set([jobs[0].id]));
    expect(document.getElementById("job-card")?.style.display).toBe("none");
    restoreJobVisibility();
  });

  it("fails closed on the login route", () => {
    window.history.pushState({}, "", "/login");
    document.body.innerHTML = '<a href="/jobs/77" aria-label="Job">Job listing details here</a>';
    expect(extractJobs()).toEqual([]);
    window.history.pushState({}, "", "/jobs");
  });

  it("recognizes the authenticated PolyU search-result route and uses its numeric job id", () => {
    window.history.pushState({}, "", "/job-posts?id=4173");
    document.body.innerHTML = `
      <section aria-label="Result">
        <a href="/job-posts?id=4201&t=j">
          <article id="polyu-card-4201">
            <h3>Coordinator (Air Freight Forwarding)</h3>
            <p>Yusen Logistics (Hong Kong) Limited</p>
            <span>Graduate Position</span>
            <p>Posted on: Last Friday | Closing On: 2026-07-31</p>
          </article>
        </a>
      </section>`;

    const jobs = extractJobs();

    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      id: "polyu-4201",
      title: "Coordinator (Air Freight Forwarding)",
      company: "Yusen Logistics (Hong Kong) Limited",
      categories: ["graduate"],
      url: "https://jobboard-sao.polyu.edu.hk/job-posts?id=4201&t=j",
    });
    applyJobVisibility(new Set(["polyu-4201"]));
    expect(document.getElementById("polyu-card-4201")?.closest("a")?.style.display).toBe("none");
    window.history.pushState({}, "", "/jobs");
  });

  it("keeps equal job titles as separate jobs when their numeric ids differ", () => {
    window.history.pushState({}, "", "/job-posts?id=4173");
    document.body.innerHTML = `
      <section>
        <a href="/job-posts?id=4173&t=j"><h3>Graduate Engineer</h3><p>Company A</p><span>Graduate Position</span></a>
        <a href="/job-posts?id=4172&t=j"><h3>Graduate Engineer</h3><p>Company B</p><span>Graduate Position</span></a>
      </section>`;

    const jobs = extractJobs();

    expect(jobs).toHaveLength(2);
    expect(jobs.map((job) => job.id).sort()).toEqual(["polyu-4172", "polyu-4173"]);
    expect(jobs.map((job) => new URL(job.url).searchParams.get("id")).sort()).toEqual(["4172", "4173"]);
    window.history.pushState({}, "", "/jobs");
  });

  it("detects each card category independently from the currently selected left-side result", () => {
    window.history.pushState({}, "", "/job-posts?id=4173&t=j");
    document.body.innerHTML = `
      <section aria-label="Result">
        <a href="/job-posts?id=4173&t=j"><article><h3>Graduate Engineer</h3><p>Company A</p><span>Graduate Position</span></article></a>
        <a href="/job-posts?id=4172&t=j"><article><h3>Software Intern</h3><p>Company B</p><span>Internship Position</span></article></a>
        <a href="/job-posts?id=4171&t=j"><article><h3>Office Assistant</h3><p>Company C</p><span>Part-time Position</span></article></a>
      </section>`;

    const categories = new Map(extractJobs().map((job) => [job.id, job.categories]));

    expect(categories.get("polyu-4173")).toEqual(["graduate"]);
    expect(categories.get("polyu-4172")).toEqual(["internship"]);
    expect(categories.get("polyu-4171")).toEqual(["part-time"]);
    window.history.pushState({}, "", "/jobs");
  });
});
