# Privacy Policy

Last updated: August 11, 2026

PolyU Job Intelligence Assistant is an independent, unofficial, local-first Chrome extension. It is not affiliated with or endorsed by The Hong Kong Polytechnic University. This policy explains what data the extension handles, why it is needed, where it is stored, and when it may leave the user's device.

## Data handled by the extension

The extension may handle the following data solely to provide job matching, ranking, search, and optional AI-assisted analysis:

- Matching-related student profile and CV-derived information, including degree, faculty or independent school, academic unit, major, optional PolyU programme code and academic year, education, internship experience, skills, projects, certifications, languages, interests, preferred work locations, and availability. The structured student profile does not contain a name, personal summary, email address, or phone number.
- User-supplied AI provider settings and API keys.
- Content and URLs from authenticated pages on `https://jobboard-sao.polyu.edu.hk/`, including job titles, descriptions, companies, locations, dates, requirements, and numeric job identifiers.
- Natural-language job-search queries entered by the user.
- Company names, rough job locations, source-verified official website links, website identity reasons and confidence, public-source summaries, and source links used for optional company research.
- For optional PolyU programme research, the entered degree, major, department, optional programme code and academic year, plus the returned programme identity, curriculum domains, subject names, career areas, summary, confidence, research status, and official PolyU source links.
- Extension preferences, selected job types, ranking settings, draggable-widget position, consent state, optional manually entered latitude/longitude used only for local sunrise/sunset theme calculation, and locally cached company-research results.
- Optional Job Watch data, including user-saved PolyU search URLs, task names, account aliases used only as local labels, daily or weekly schedules, run status, deduplicated job-result snapshots, user-assigned application status, and local notes.
- Optional email-delivery data, including the recipient email address, minimum AI-score threshold, maximum jobs per message, Gmail connection timestamp, consent state, and local anti-duplicate delivery receipts containing task IDs, job-result IDs, Gmail message IDs, and send times.

The extension does not request Chrome history, cookies, or password permissions. It does not read, separately store, or transmit PolyU passwords or the values of PolyU SSO cookies. Browser-managed authentication is used only to request the PolyU Job Board pages that the signed-in user has chosen to analyze.

## Local processing and storage

Basic CV extraction, multilingual concept normalization, local matching, scoring, ranking, filtering, and fallback keyword search run on the user's device without contacting an AI provider.

The original CV file and raw CV text are not saved to persistent storage. Before optional AI CV extraction, the extension locally removes detected name headers, email addresses, phone numbers, and personal-summary sections. Confirmed matching-related profile data, preferences, provider configuration, API keys, consent state, optional programme-research record, cache data, Job Watch tasks, and Job Watch results are stored in `chrome.storage.local`. If the user selects the sunrise/sunset appearance mode, manually entered latitude and longitude are stored as preferences and processed only on the device. The extension does not request the browser geolocation permission or transmit those theme coordinates. Legacy stored profile records are migrated the next time they are read (or the encrypted vault is unlocked): name, personal-summary, email, and phone fields are deleted, while legacy experience entries are moved into the internship-experience field. Job Watch keeps at most 2,000 recent deduplicated result records to reduce the risk of exhausting extension storage. The optional encrypted vault protects the student profile, provider credentials, and programme-research record with AES-256-GCM; its passphrase is not stored and cannot be recovered by the developer.

The active vault key is kept in `chrome.storage.session` for the browser session and is restricted to trusted extension contexts. Company-research results contain public-source summaries, links, and website-identity findings only. Verified official website identities expire after 90 days. Grounded credibility results expire after 30 days, while inconclusive website or credibility results expire after 24 hours. A source-verified PolyU programme result is reused for up to 90 days; a limited, ambiguous, or unresolved result is reused for up to 24 hours. The user can refresh or delete the programme record in the extension settings.

When the user enables Job Watch, Chrome alarms may create a non-active PolyU Job Board tab at the saved daily or weekly time. The extension uses the existing browser-managed PolyU session, reads visible job-result content, applies local title filtering, verifies shortlisted authenticated job details, and—only while the current versioned job-data notice remains accepted—sends each verified shortlisted job to the selected AI provider for scoring. If company research is enabled, the company name and rough location may also be sent to the provider's grounded web-search feature. Job Watch may reuse a fresh, exact programme record that the user previously created, but it never starts or refreshes PolyU programme web research automatically. The extension then updates the local list, closes the background tab, and displays a Chrome notification. If the user separately connects Gmail, enters a recipient, accepts the Gmail-delivery notice, and enables email delivery, a successful run may send one summary containing only newly discovered jobs with final AI scores at or above the saved threshold. Local receipts prevent the same result from being included again for that watch. Chrome must be running; sleeping or powered-off devices are not awakened. If consent, sign-in, verification, reliable extraction, AI scoring, or Gmail authorization is unavailable, the affected action stops or is marked as needing attention instead of reporting false success.

Users can edit or delete stored information in the extension settings, download Job Watch results as CSV, JSON, or Markdown, clear the extension's site data through Chrome, or uninstall the extension.

## Optional third-party AI transfers

The extension has no developer-operated backend. Data leaves the device only when the user configures a supported provider and deliberately uses an optional AI feature:

- **AI CV extraction:** After the user clicks the AI extraction button, locally sanitized CV text is sent to the selected provider to propose matching-related structured fields such as education, skills, and internship experience. Detected name headers, contact details, and personal-summary sections are removed first. The user must review the result before saving it.
- **Per-job AI analysis:** After the user accepts the versioned authenticated-job-data notice, one retained job is sent per request when the user starts analysis manually or an enabled scheduled Job Watch runs. The request contains the extracted job-page text and matching-related profile fields only; the student profile has no name, personal summary, email, or phone field.
- **Natural-language search:** The query is sent only after the user clicks the search action. If AI is unavailable, the extension uses local keyword matching.
- **Company research:** When enabled, a unique company name and rough job location are sent to the selected provider's grounded web-search feature. The first request prioritizes independent evidence. If evidence is insufficient and no recent website-identity cache exists, a second grounded request searches for and verifies a possible official website using matching name, location/address, business activity, and contact-domain signals. An official website alone is treated as self-published identity evidence, not independent proof of credibility. Ambiguous identities remain neutral. Returned public-source summaries, links, website-identity reasons, and confidence may be cached locally.
- **PolyU programme research:** Only after the user manually starts the feature and accepts the current versioned AI-data notice, the entered degree, major, department, optional programme code and academic year, selected interface language, and an extension-generated instruction to find and verify official PolyU sources are sent to the selected OpenAI or Gemini grounded-search service. The extension retains only HTTPS citations on `polyu.edu.hk` or its subdomains and excludes the authenticated Job Board. It does not send CV text, grades, name, personal summary, email address, phone number, PolyU password, SSO cookie, session token, or verification code for this request. Ambiguous or unresolved identities remain limited and add no matching terms. Verified results may be retained for up to 90 days and limited results for up to 24 hours, and users can refresh or delete the record. Job Watch never starts this research automatically. No new Chrome host permission is used because the selected provider performs the public-source search and the extension treats returned links and summaries only as data.
- **Gmail email delivery:** Only after the user separately connects a Google account through Chrome Identity, enters a recipient email address, accepts the Gmail-delivery notice, and enables the feature, the extension sends the recipient address, watch name, selected job titles, companies, locations, final AI scores, closing dates, and original PolyU job links to Google Gmail API to create the requested notification email. The extension requests only the `gmail.send` OAuth scope. Chrome manages OAuth authorization; the extension uses the resulting access token transiently and does not store the Gmail password or OAuth access token in `chrome.storage`. Disconnecting Gmail disables automatic delivery and clears extension-cached authorization tokens. Google's privacy, security, and retention terms apply.

The supported third-party providers for general optional AI features are DeepSeek, OpenAI, and Google Gemini. Source-backed company and PolyU programme research is available only through OpenAI and Gemini in this version; DeepSeek remains neutral or unavailable for those web-research paths because the extension has no verified DeepSeek search route that returns sources. The user's API key is sent only to the selected provider over HTTPS as authentication for the user's own request. The provider's privacy, security, billing, and retention terms apply. Live-search and AI results may be incomplete or inaccurate, and users should verify original job pages and cited sources.

Consent can be revoked in the AI provider settings. Revocation blocks new authenticated job-detail, company-research, and PolyU programme-research requests until the current notice is accepted again.

## Data not collected by the developer

The extension does not:

- Operate analytics, advertising, tracking, or telemetry services.
- Send profile, CV, job, browsing, or API-key data to the developer.
- Sell user data or transfer it for advertising, profiling, lending, or creditworthiness decisions.
- Build a general browsing-history record or monitor activity outside the PolyU Job Board.
- Automatically submit job applications. Email is sent only through the separately connected and consented Gmail delivery feature described above.
- Store PolyU passwords, copy PolyU authentication cookies, bypass verification challenges, or evade website anti-automation controls.
- Download or execute remote JavaScript or WebAssembly.

All executable code is included in the extension package. Responses from websites and AI providers are treated as data and are never evaluated as code.

## Limited Use disclosure

Information obtained through Chrome extension permissions is used only to provide or improve the extension's single purpose: helping the user match, review, search, and rank PolyU Job Board opportunities. User data is transferred only when necessary to provide a user-requested feature, comply with applicable law, or protect security. It is not used for personalized advertising, sold to third parties, used for unrelated purposes, or made available for human review by the developer.

## Changes and contact

Material changes to these practices will be disclosed in the extension and reflected in this policy before the changed data handling occurs.

For privacy questions or bug reports, use the public issue tracker:

https://github.com/yutok0423gh/PolyU-Job-Assistant/issues

The project repository is:

https://github.com/yutok0423gh/PolyU-Job-Assistant
