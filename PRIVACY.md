# Privacy Policy

Last updated: July 23, 2026

PolyU Job Intelligence Assistant is an independent, unofficial, local-first Chrome extension. It is not affiliated with or endorsed by The Hong Kong Polytechnic University. This policy explains what data the extension handles, why it is needed, where it is stored, and when it may leave the user's device.

## Data handled by the extension

The extension may handle the following data solely to provide job matching, ranking, search, and optional AI-assisted analysis:

- Student profile and CV-derived information, including name, email address, phone number, education, experience, skills, interests, preferred work locations, and availability.
- User-supplied AI provider settings and API keys.
- Content and URLs from authenticated pages on `https://jobboard-sao.polyu.edu.hk/`, including job titles, descriptions, companies, locations, dates, requirements, and numeric job identifiers.
- Natural-language job-search queries entered by the user.
- Company names, rough job locations, public-source summaries, and source links used for optional company research.
- Extension preferences, selected job types, ranking settings, draggable-widget position, consent state, and locally cached company-research results.

The extension does not request Chrome history, cookies, or password permissions. It does not read, separately store, or transmit PolyU passwords or the values of PolyU SSO cookies. Browser-managed authentication is used only to request the PolyU Job Board pages that the signed-in user has chosen to analyze.

## Local processing and storage

Basic CV extraction, local matching, scoring, ranking, filtering, and fallback keyword search run on the user's device without contacting an AI provider.

The original CV file and raw CV text are not saved to persistent storage. Confirmed structured profile data, preferences, provider configuration, API keys, consent state, and cache data are stored in `chrome.storage.local`. The optional encrypted vault protects the student profile and provider credentials with AES-256-GCM; its passphrase is not stored and cannot be recovered by the developer.

The active vault key is kept in `chrome.storage.session` for the browser session and is restricted to trusted extension contexts. Company-research results contain public-source summaries and links only. Grounded results expire after 30 days and inconclusive results expire after 24 hours.

Users can edit or delete stored information in the extension settings, clear the extension's site data through Chrome, or uninstall the extension.

## Optional third-party AI transfers

The extension has no developer-operated backend. Data leaves the device only when the user configures a supported provider and deliberately uses an optional AI feature:

- **AI CV extraction:** After the user clicks the AI extraction button, readable CV text is sent to the selected provider to propose structured profile fields. The user must review the result before saving it.
- **Per-job AI analysis:** After the user accepts the versioned authenticated-job-data notice and starts analysis, one retained job is sent per request. The request contains the extracted job-page text and matching-related profile fields. It omits the student's name, email address, and phone number.
- **Natural-language search:** The query is sent only after the user clicks the search action. If AI is unavailable, the extension uses local keyword matching.
- **Company research:** When enabled, a unique company name and rough job location are sent to the selected provider's grounded web-search feature. Returned public-source summaries and links may be cached locally.

The supported third-party providers are DeepSeek, OpenAI, and Google Gemini. The user's API key is sent only to the selected provider over HTTPS as authentication for the user's own request. The provider's privacy, security, billing, and retention terms apply. Live-search and AI results may be incomplete or inaccurate, and users should verify original job pages and cited sources.

Consent for authenticated job-detail analysis can be revoked in the AI provider settings, which blocks further job-detail and company-research requests.

## Data not collected by the developer

The extension does not:

- Operate analytics, advertising, tracking, or telemetry services.
- Send profile, CV, job, browsing, or API-key data to the developer.
- Sell user data or transfer it for advertising, profiling, lending, or creditworthiness decisions.
- Build a general browsing-history record or monitor activity outside the PolyU Job Board.
- Automatically submit job applications or send email.
- Download or execute remote JavaScript or WebAssembly.

All executable code is included in the extension package. Responses from websites and AI providers are treated as data and are never evaluated as code.

## Limited Use disclosure

Information obtained through Chrome extension permissions is used only to provide or improve the extension's single purpose: helping the user match, review, search, and rank PolyU Job Board opportunities. User data is transferred only when necessary to provide a user-requested feature, comply with applicable law, or protect security. It is not used for personalized advertising, sold to third parties, used for unrelated purposes, or made available for human review by the developer.

## Changes and contact

Material changes to these practices will be disclosed in the extension and reflected in this policy before the changed data handling occurs.

For privacy questions, contact the maintainer through the repository at:

https://github.com/Yutok2007/PolyU-Job-Assistant
