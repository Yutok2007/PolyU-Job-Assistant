# PolyU Job Intelligence Assistant

A local-first Chrome extension that extracts credible job postings from the PolyU Job Board, ranks them against a student profile, hides low-match jobs, and optionally uses DeepSeek, OpenAI, or Gemini for richer analysis and natural-language search.

## Product specification

See [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) for the complete product overview, interaction trees, data and permission boundaries, failure paths, code map, and acceptance-test matrix for v2.0.1.

## Included

- Manifest V3 extension built with React and TypeScript
- Privacy-minimized student profile containing matching-related fields only; no stored name, personal summary, email, or phone
- CV-first onboarding with local PDF, DOCX, TXT, and MD text extraction
- Current official PolyU faculty/school → academic-unit → major selection, including FENG and other official abbreviations
- Optional AI extraction into an editable structured candidate profile
- Concept-based matching across English, Simplified Chinese, Traditional Chinese, and common discipline, skill, and job-title aliases while preserving the original text for review
- Optional AES-256-GCM encrypted local vault for the student profile and AI API keys
- Transparent ranking formula: major 40%, skills 30%, interests 15%, location 5%, period 10%
- Reversible low-match filtering
- Strict JSON-LD and semantic DOM extraction with safe failure behavior
- Optional, consent-gated AI analysis started manually or by an enabled Job Watch schedule, plus source-backed company credibility research through OpenAI web search or Gemini Google Search grounding
- Optional, user-started PolyU programme research through OpenAI or Gemini grounded search, with strict official-source validation and no added Chrome host permission
- Versioned, revocable consent required before authenticated job details can be sent to an AI provider
- Local title-first prefiltering before detail crawling, reducing detail/API work without spending tokens during the first stage
- One independent AI request per retained and verified job, extracting work location, hours, posting/closing/start/end dates, employment period, required skills, and relevant majors
- Strict authenticated detail crawling with numeric-ID/title verification, two direct-fetch attempts, and a same-origin dynamically rendered fallback before AI scoring
- Configurable Top 20, Top 50, Top 100, or custom multi-page title scan (Top 100 by default), followed by a configurable detail/AI candidate cap (40 by default)
- Draggable Job Assistant launcher with a locally persisted, viewport-safe position
- Experimental Job Watch tasks that revisit a user-saved PolyU search daily or weekly in a non-active tab, deduplicate results locally, notify on new jobs, optionally send consent-gated Gmail summaries, and export CSV, JSON, or Markdown
- Visible five-part score breakdown; the total is always calculated from the disclosed weights
- Separate company profile labels (established enterprise, established technology, growth-stage, small/local, or limited public evidence), evidence confidence, and clickable sources
- Confidence-weighted company ranking adjustment capped at ±10 points; no sources means no adjustment, and limited evidence is never treated as proof that a company is untrustworthy
- Independent-evidence company search with an official-website discovery fallback only when evidence is insufficient
- Two-layer provider/language/location-isolated caching (90 days for verified official websites, 30 days for grounded credibility, 24 hours for inconclusive results)
- Local programme-context retention of up to 90 days for verified results and 24 hours for limited results, with manual refresh and deletion
- PolyU job requirement categories for Graduate, Part-time, Temporary, Internship, and Work-on-Campus positions
- Natural-language search with a local fallback
- Switchable English, Simplified Chinese, and Traditional Chinese interfaces
- Day, night, system-following, and locally calculated sunrise/sunset appearance modes; the optional coordinate mode uses manually entered coordinates and requires no browser geolocation permission
- Chinese-aware local query, location, and internship-month matching
- Isolated Shadow DOM job-board interface, extension popup, and full settings page
- Unit tests for extraction, scoring, search, authenticated access, and encrypted storage

## Build

```powershell
pnpm install
pnpm check
pnpm test
pnpm build
```

The unpacked extension is written to `dist/`. In Chrome, open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select that folder.

Optional Gmail delivery requires a Google Cloud OAuth client of type **Chrome Extension**, the Gmail API, and the `gmail.send` scope. The checked-in manifest contains the public OAuth client ID and Chrome Web Store public key required to keep the published extension ID stable. These values identify the application and are not secrets. A different deployment can override the OAuth client ID during its build:

```powershell
$env:POLYU_GMAIL_OAUTH_CLIENT_ID="123456789-your-client.apps.googleusercontent.com"
pnpm build
```

The OAuth client must remain tied to the final extension ID and its Google OAuth consent screen must be configured. No OAuth client secret belongs in this repository or extension package.

## First use

1. Open the extension settings and upload a PDF, DOCX, TXT, or MD CV. The extension fills matching-related fields locally and ignores contact details and personal summaries.
2. Optionally select an AI provider, read and tick the authenticated-job data consent statement, save its API key, then choose **Extract key information with AI** and review every extracted field. API fields remain disabled until the current consent notice is accepted.
3. Confirm the inferred faculty or independent school, academic unit, and major, then add or correct skills, internship experience, interests, preferred locations, and availability.
4. Optionally enter the PolyU programme code and academic year, then manually choose **Research official programme**. Review the identified programme and every official source before allowing that context to assist major matching. OpenAI or Gemini is required; DeepSeek does not provide this source-backed research path.
5. Open **Security**, create a vault passphrase of at least 12 characters, and keep it somewhere safe. It cannot be recovered.
6. Sign in to the PolyU Job Board and open a page containing job listings.
7. Under **Matching & filters**, choose the target job types, the Top 20/50/100 or custom title-scan amount, and the maximum number of candidates that may proceed to detail and AI analysis. Defaults: 100 title cards and 40 detail candidates.
8. Open the assistant and choose **Scan Top N, prefilter & AI score**. It reads every card's title and job-type tag independently, excludes unselected types, and ranks titles locally against the student's major, skills, interests, and any fresh exact programme context without using API tokens. Only the retained candidates proceed to verified detail crawling and individual AI requests.

Each detail result must match the requested numeric job ID and title. A failed or redirected login page is never treated as a successful crawl. Jobs that still fail after retry and dynamic rendering remain visible without a final score and are not sent to the AI provider.

Opening or refreshing the Job Board never hides or rearranges its cards. DOM filtering remains inactive until the user explicitly starts collection from the assistant; a new page load resets that activation.

## Matching pipeline

`CV upload → local basic extraction → optional AI key-information extraction → user review → optional user-started official programme research → multilingual concept normalization → job-type filter → configurable title scan → local title prefilter → authenticated detail crawl for retained candidates → per-factor scoring → fixed-weight personal match → source-backed company research → confidence-limited ranking adjustment → ranking`

The five personal-match factors remain major relevance 40%, skill matching 30%, career interests 15%, location 5%, and internship period 10%. AI may propose each factor score and extract missing job fields, but it cannot provide an independent personal-match total: the extension calculates it from those five visible components.

Company credibility is a separate ranking signal. A source-backed score is centered at neutral 50 and can move the displayed ranking score by at most ±10 points; the adjustment is multiplied by evidence confidence. The first search prioritizes independent evidence. When that evidence is insufficient, a second grounded search tries to identify the official website by checking at least two signals such as company name, location/address, business activity, and contact domain. A source-backed website is saved only when the exact entity can be resolved; ambiguous same-name companies stop with a neutral factor. An official website by itself produces no credibility adjustment. Company size and credibility are deliberately separate: a small or early-stage employer can still be credible, and “limited public evidence” is an uncertainty label rather than an accusation.

Job type is intentionally separate from that total. Students can select multiple target categories in their profile, use the category pills and counts on the ranking panel, and include a category in natural-language searches. Detected categories appear on each job card.

## Optional PolyU programme research

Programme research is an optional, manual aid for PolyU students whose programme name may be written differently across a CV, the university website, and an employer's requirements. After the user enters a degree, major, department, and optional programme code and academic year, the selected OpenAI or Gemini grounded-search service looks for the corresponding public PolyU programme or curriculum pages. DeepSeek is not used for this feature because this build has no verified DeepSeek web-search path that returns sources.

The request sends the entered degree, major, department, optional programme code and academic year, the selected interface language, and an extension-generated instruction to search and verify official PolyU sources. It does not send CV text, grades, name, personal summary, email address, phone number, PolyU password, SSO cookie, session token, or verification code. Research starts only after the user explicitly requests it and the current versioned AI-data consent notice is accepted.

Returned citations must use HTTPS and belong to `polyu.edu.hk` or one of its subdomains. The authenticated Job Board is excluded from programme sources. If the exact programme cannot be distinguished from a same-name, old, or otherwise ambiguous result, the record remains limited and contributes no matching terms. A verified programme record may help with major relevance and the local title prefilter, but curriculum content never proves that the student completed a subject, took an elective, earned a grade, or possesses a skill.

One sanitized programme record is stored locally with the profile and may be protected by the encrypted vault. A verified result is treated as fresh for up to 90 days; a limited result is retained for up to 24 hours. Users can refresh or delete it at any time. Job Watch may reuse a fresh exact record already on the device, but it never starts or refreshes programme web research automatically. No additional Chrome host permission is required: the selected provider's grounded-search tool visits public sources, and the extension treats returned links and summaries only as data.

## Encrypted local storage

The vault uses PBKDF2-SHA-256 to derive an AES-256-GCM key from the user's passphrase. It stores only the salt, IV, authentication-protected ciphertext, and non-sensitive preferences in persistent Chrome local storage. The active key is kept in Chrome session storage with access restricted to trusted extension contexts; closing the browser removes that session key, so the vault must be unlocked again.

Enabling the vault migrates the existing student profile and AI provider settings, then removes their plaintext copies. The extension does not read or separately store PolyU passwords or SSO cookies. PolyU authentication remains entirely browser-managed.

## Authenticated Job Board access

The extension does not read or store PolyU credentials. PolyU SSO runs in its normal login page. When sign-in returns the browser to `https://jobboard-sao.polyu.edu.hk/`, Chrome automatically injects the extension's static content script on every route under that origin. The script reads the already-authenticated page DOM in Chrome's isolated extension world; it does not need cookie access.

Open the extension popup to verify the current tab. It reports whether the assistant is connected after sign-in, waiting for sign-in, outside the Job Board, or blocked by the browser's site-access setting. If a tab predates an extension install/update, opening the popup uses the temporary active-tab grant to inject the packaged content script once, avoiding a repeated reload loop.

PolyU search results use routes such as `/job-posts?id=4201&t=j`. The extractor validates the numeric `id`, uses it as the stable job identifier, binds only the corresponding result card, and reads the currently rendered detail pane when its `id` matches the selected job. Different numeric IDs always remain separate jobs, even when their titles are identical.

When collection starts, the assistant reads small text elements inside each card so one selected detail pane cannot supply the category for neighboring results. If the profile contains target job types, only cards carrying one of those recognized tags count toward Top N; other and unrecognized tags are excluded before detail requests or AI scoring. The assistant follows only an enabled control that can be verified as the next result page, waits for the numeric job-ID set to change, deduplicates IDs, and stops safely if no further verified page is available.

The collapsed Job Assistant can be dragged with mouse, pen, or touch. The open panel has a drag handle in its header. Its center position is stored in Chrome local storage and clamped so the component stays reachable when the viewport changes.

The ranking panel's profile setup action asks the background service worker to open `options.html#profile`. The settings page follows that section link, so the action opens the personal profile directly (after the local-vault unlock screen when encryption is enabled).

## Job Watch

Job Watch is an experimental advanced feature. On a valid PolyU search page, choose **Save current search** in the Job Assistant, then finish the schedule under **Settings → Advanced · Job Watch**. A task can run daily or weekly at a local time, read a custom limit from 1 to 200 jobs, pause or resume, run immediately, and optionally catch up once when Chrome restarts after a missed schedule.

At run time, the extension creates a non-active tab for the exact saved URL and reuses Chrome's existing browser-managed PolyU session. It never stores a PolyU username, password, cookie, session token, or verification code. Sign-in pages, verification challenges, unrecognized redirects, missing content scripts, page-change loops, and unverified pagination stop the run safely and produce an attention notification instead of a false completion message.

Verified results are deduplicated using the numeric PolyU job ID when available, with a normalized title/company/location/URL fallback. Old local-rule scores are removed during migration. The local list displays and sorts only the final AI ranking score (the fixed-weight AI profile match plus any confidence-limited company adjustment); jobs not yet analyzed are marked as awaiting AI. The list supports new, seen, saved, applied, and ignored states, local notes, task/status/date filters, batch status changes, original-page links, and UTF-8 CSV, JSON, or Markdown downloads. At most 2,000 recent result records are retained in `chrome.storage.local`.

An enabled scheduled run first filters titles locally, verifies the shortlisted authenticated detail pages, and then sends one verified job per request to the selected AI provider. It runs only while the current job-data consent notice is accepted; otherwise the task is marked as needing attention. Company names and rough locations are additionally sent only when company web research is enabled. Chrome must be running, alarms do not wake a sleeping or powered-off device, and provider requests may incur the user's own API charges.

Automatic email is a separate opt-in. The user must connect Gmail through Chrome Identity, enter a recipient, accept the Gmail-delivery notice, and enable delivery. After a run, only newly discovered results with completed final AI scores at or above the saved threshold are eligible. The extension sends one HTML summary containing up to 30 top-ranked jobs through Gmail API and records bounded local receipts to prevent repeated delivery. It requests only `gmail.send`, does not store the Gmail password or OAuth access token, and never submits a job application. A mail failure is shown separately and does not delete a successfully collected local result.

Job Watch may use a still-fresh, exact programme record that the user previously researched, but a schedule never initiates or refreshes programme research and never sends programme fields solely for that purpose.

## Extraction compatibility

The public website redirects job seekers to PolyU SSO, so authenticated listing markup is not available to this project. The extractor first consumes Schema.org `JobPosting` data, then checks only links and containers with credible job semantics. It does not use broad selectors that could hide unrelated page sections.

If the authenticated board uses opaque links with no structured or semantic job evidence, capture a sanitized job-card DOM sample and add a verified adapter in `src/extractor/index.ts`.

## AI behavior

Local personal matching does not require an API key. AI requests are made directly from the extension service worker to the selected provider. Authenticated-job analysis, company research, and official PolyU programme research require the current authenticated-job consent notice; CV extraction and natural-language search run only when the user explicitly starts those separate actions.

Official PolyU programme research is a separate manual action under the same current consent boundary. Only OpenAI and Gemini are supported for this source-backed search. The provider receives the degree, major, department, optional programme code and academic year, interface language, and an extension-generated official-source search instruction; no CV text, grades, contact details, or PolyU authentication data is included. The extension accepts only validated official PolyU HTTPS citations, stores verified results for up to 90 days and limited results for up to 24 hours, and lets the user refresh or delete the record. DeepSeek remains unavailable for this research path, and Job Watch does not start it automatically.

With company research enabled, OpenAI uses the Responses API `web_search` tool and Gemini uses `google_search` grounding. The extension validates and displays returned HTTP(S) source links. It searches independent evidence first and performs a second official-website discovery search only when the first result is insufficient and no recent discovery cache exists. Verified website identities are cached for 90 days; grounded credibility results for 30 days; inconclusive results for 24 hours. Credibility cache keys include provider, interface language, normalized company name, and rough location so same-name entities in different locations do not share a result. Two links from the same base domain still count as one independent source. The selected provider receives only the company name and rough job location for these requests. DeepSeek remains neutral because this build does not use an unverified source-backed DeepSeek search path. Provider requests time out after 60 seconds, and repeated failures stop the remaining batch. Live-search results can be incomplete or wrong and may incur extra provider search/token charges, so users should open the displayed sources before relying on a ranking.
