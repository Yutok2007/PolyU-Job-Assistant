# Chrome Web Store privacy form answers

These answers describe the v2.0.0 local build as of August 11, 2026. Recheck the final packaged version, injected Gmail OAuth client ID, OAuth consent-screen status, and public policy before submission.

## Single purpose description

PolyU Job Intelligence Assistant has one purpose: to help signed-in PolyU students find, review, and track better-fit opportunities on the PolyU Job Board. It compares visible listings with a user-managed profile and provides explainable filtering, ranking, saved-search monitoring, optional AI analysis, and optional Gmail summaries of newly matched jobs. CV import, multilingual concept matching, job-type filters, Job Watch, exports, source-backed company research, and user-started research of official PolyU programme pages directly support this purpose. It does not submit applications, read PolyU passwords, track unrelated browsing, or display advertising.

## storage justification

The storage permission keeps the matching profile (degree, faculty or independent school, academic unit, major, optional programme code/year, education, skills, internship experience, interests, locations, and availability), preferences, language/theme, scan limits, widget position, consent, and provider settings between sessions. It also stores user-supplied API keys, company-research cache entries, Job Watch schedules/results/statuses/notes, one optional source-linked PolyU programme record, and optional Gmail-delivery settings: recipient address, score threshold, message limit, consent, connection time, and bounded anti-duplicate receipts. Gmail passwords and OAuth access tokens are not stored. The profile excludes name, personal summary, email, and phone. Optional sunrise/sunset coordinates stay on-device. The profile, programme record, and provider credentials may be protected in the AES-256-GCM local vault. Storage is not used for analytics or advertising.

## identity justification

The identity permission is used only for the optional Gmail notification feature. After the user clicks Connect Gmail, Chrome displays Google's authorization flow for the extension's configured OAuth client and the single `gmail.send` scope. The extension uses the returned access token only to send user-requested Job Watch summaries through Gmail API. Chrome manages authorization caching; the extension does not store Gmail passwords or OAuth access tokens. Disconnecting disables email delivery and clears extension-cached authorization tokens. Identity is not used for PolyU sign-in, tracking, advertising, or account profiling.

## alarms justification

The alarms permission schedules user-created Job Watch tasks for a selected daily or weekly local time. An alarm only starts a saved PolyU Job Board search while Chrome is running. Missed alarms do not wake a sleeping or powered-off device; if the user enables catch-up, one missed task may run after the next Chrome startup. Alarms are not used for tracking, advertising, analytics, or unrelated background activity.

## notifications justification

The notifications permission shows one local system notification after a Job Watch run completes, stating how many jobs were found and how many are new. It also reports when a saved search needs attention because sign-in, verification, page loading, or reliable extraction failed. Clicking the notification opens the extension's local Job Watch page. Notifications do not contain CV text, API keys, passwords, or full job descriptions.

## activeTab justification

The activeTab permission is used only after the user opens the extension popup. It lets the popup inspect the currently active tab to report whether it is a PolyU sign-in page, a supported PolyU Job Board page, or an unrelated page. On a supported Job Board tab that was already open before installation or an extension update, the temporary grant also allows a one-time connection recovery. It is not used to monitor unrelated tabs or build browsing history.

## scripting justification

The scripting permission works with the user-triggered activeTab grant to verify that the packaged Job Board assistant is mounted and, when necessary, inject the packaged `content.js` once into an already-open supported tab after installation or update. It also runs a small isolated health probe that reads only the current URL and extension mount/error flags. Normal visits use the static manifest content script. No downloaded code, arbitrary user code, or remote script is executed.

## Host permission justification

`https://jobboard-sao.polyu.edu.hk/*` lets the packaged assistant read signed-in job cards/details, verify numeric job IDs, show ranking, and run user-saved Job Watch tasks in a non-active tab. It reuses the browser-managed session, stops on sign-in or verification challenges, and never stores PolyU credentials or cookies. The DeepSeek, OpenAI, and Gemini API hosts are used only for optional requests to the provider chosen by the user: sanitized CV extraction, consent-gated job analysis, natural-language search, and supported web research. User-started PolyU programme research is available only with OpenAI or Gemini. `https://gmail.googleapis.com/*` is used only after separate Gmail OAuth connection and consent to send a summary of newly matched jobs to the recipient configured by the user. The Gmail request contains the recipient address and selected job-summary fields; it never contains PolyU credentials, CV text, API keys, or SSO data. All requests use HTTPS.

## Remote code

Select: **No, I am not using remote code.**

Reason:

All executable JavaScript, dependencies, and the PDF worker are bundled in the uploaded extension package. No JavaScript, WebAssembly, module, or other executable logic is loaded from an external host. Network requests exchange authenticated PolyU job-page data or JSON/text with a user-selected AI API over HTTPS. OpenAI or Gemini may search public official PolyU programme pages after a manual user request, and the optional Gmail feature may submit an RFC 2822 message payload to Gmail API after separate consent. Returned links, summaries, and Gmail API responses are treated only as data and are never evaluated or executed as code.

## Data usage selections

Select:

- Personally identifiable information
- Authentication information
- Personal communications
- Location
- Web history
- Website content

Do not select:

- Health information
- Financial and payment information
- User activity

Clarification: "Web history" is selected conservatively because the extension reads and locally saves user-selected PolyU search URLs and numeric job URLs needed for matching and Job Watch. It does not request the Chrome history permission, build a general browsing-history list, or monitor other sites.

Clarification: "Location" covers preferred work locations, locations shown in job postings, rough company-research locations, and optional latitude/longitude that the user may manually enter for sunrise/sunset appearance changes. The theme coordinates remain on the device and are never sent to an AI provider or developer server.

## Limited-use certifications

Select all three required certifications:

- I do not sell or transfer user data to third parties outside approved uses.
- I do not use or transfer user data for purposes unrelated to the product's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

The employer credibility feature evaluates public evidence about companies for job ranking; it does not assess a user's financial creditworthiness.

## Privacy policy URL

Use this URL only after the updated `PRIVACY.md` has been committed and pushed to the public `main` branch:

https://github.com/yutok0423gh/PolyU-Job-Assistant/blob/main/PRIVACY.md
