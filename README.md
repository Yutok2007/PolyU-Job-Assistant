# PolyU Job Intelligence Assistant

A local-first Chrome extension that extracts credible job postings from the PolyU Job Board, ranks them against a student profile, hides low-match jobs, and optionally uses DeepSeek, OpenAI, or Gemini for richer analysis and natural-language search.

## Included

- Manifest V3 extension built with React and TypeScript
- Local student profile and preferences
- CV-first onboarding with local PDF, DOCX, TXT, and MD text extraction
- Optional AI extraction into an editable structured candidate profile
- Optional AES-256-GCM encrypted local vault for the student profile and AI API keys
- Transparent ranking formula: major 40%, skills 30%, interests 15%, location 5%, period 10%
- Reversible low-match filtering
- Strict JSON-LD and semantic DOM extraction with safe failure behavior
- Optional, user-triggered AI analysis and company-reputation estimate
- Versioned, revocable consent required before authenticated job details can be sent to an AI provider
- One independent AI request per collected job, extracting work location, hours, posting/closing/start/end dates, employment period, required skills, and relevant majors
- Strict authenticated detail crawling with numeric-ID/title verification, two direct-fetch attempts, and a same-origin dynamically rendered fallback before AI scoring
- Configurable Top 20, Top 50, Top 100, or custom multi-page job collection (Top 50 by default), counted after target job-type tag filtering
- Draggable Job Assistant launcher with a locally persisted, viewport-safe position
- Visible five-part score breakdown; the total is always calculated from the disclosed weights
- PolyU job requirement categories for Graduate, Part-time, Temporary, Internship, and Work-on-Campus positions
- Natural-language search with a local fallback
- Switchable English, Simplified Chinese, and Traditional Chinese interfaces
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

## First use

1. Open the extension settings and upload a PDF, DOCX, TXT, or MD CV. The extension fills basic fields locally without uploading the file.
2. Optionally select an AI provider, read and tick the authenticated-job data consent statement, save its API key, then choose **Extract key information with AI** and review every extracted field. API fields remain disabled until the current consent notice is accepted.
3. Add or correct any information manually, especially interests, preferred locations, and availability.
4. Open **Security**, create a vault passphrase of at least 12 characters, and keep it somewhere safe. It cannot be recovered.
5. Sign in to the PolyU Job Board and open a page containing job listings.
6. Under **Matching & filters**, choose the target job types and Top 20, Top 50, Top 100, or a custom collection amount. Top 50 is the default.
7. Open the assistant and choose **Collect Top N & AI score**. It reads every card's job-type tag independently, excludes types not selected in the profile, walks verified result-page controls until it reaches the requested eligible count, deduplicates by numeric ID, and only then reads details. Each job is sent in a separate API request for structured extraction and scoring before the complete set is ranked.

Each detail result must match the requested numeric job ID and title. A failed or redirected login page is never treated as a successful crawl. Jobs that still fail after retry and dynamic rendering remain visible with a local-only score and are not sent to the AI provider.

Opening or refreshing the Job Board never hides or rearranges its cards. DOM filtering remains inactive until the user explicitly starts collection from the assistant; a new page load resets that activation.

## Matching pipeline

`CV upload → local basic extraction → optional AI key-information extraction → user review → per-card job-type tag filter → multi-page listing collection → authenticated job-detail collection → per-factor scoring → fixed-weight total → ranking`

The five factors are major relevance 40%, skill matching 30%, career interests 15%, location 5%, and internship period 10%. AI may propose each factor score and extract missing job fields, but it cannot provide an independent total: the extension calculates the final score from those five visible components.

Job type is intentionally separate from that total. Students can select multiple target categories in their profile, use the category pills and counts on the ranking panel, and include a category in natural-language searches. Detected categories appear on each job card.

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

## Extraction compatibility

The public website redirects job seekers to PolyU SSO, so authenticated listing markup is not available to this project. The extractor first consumes Schema.org `JobPosting` data, then checks only links and containers with credible job semantics. It does not use broad selectors that could hide unrelated page sections.

If the authenticated board uses opaque links with no structured or semantic job evidence, capture a sanitized job-card DOM sample and add a verified adapter in `src/extractor/index.ts`.

## AI behavior

Local ranking does not require an API key. AI requests are made directly from the extension service worker to the selected provider and only after a user action. Company reputation is clearly treated as an estimate based on supplied posting context; this build does not claim to perform live web research.
"# PolyU-Job-Assistant" 
