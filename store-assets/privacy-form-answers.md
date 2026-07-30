# Chrome Web Store privacy form answers

These answers describe the current local build as of July 30, 2026. Recheck the final packaged version and public policy before submission.

## Single purpose description

PolyU Job Intelligence Assistant has one purpose: to help signed-in PolyU students find, review, and track better-fit opportunities on the PolyU Job Board. It reads job listings only on jobboard-sao.polyu.edu.hk, compares them with a user-managed student profile, and presents explainable filtering, ranking, saved-search monitoring, local job lists, and optional AI-assisted analysis. CV import, job-type filters, scheduled Job Watch tasks, exports, and source-backed company research directly support this purpose. It does not submit applications, read PolyU passwords, track unrelated browsing, send email, or display advertising.

## storage justification

The storage permission is required to keep matching-related student fields (education, skills, internship experience, projects, interests, preferred locations, and availability), matching preferences, selected job types, scan limits, language, appearance mode, optional manually entered sunrise/sunset latitude and longitude, widget position, consent state, and optional AI provider configuration between browser sessions. The appearance coordinates stay local, are used only for on-device sunrise/sunset calculation, and do not require Chrome's geolocation permission. The structured profile does not store a name, personal summary, email address, or phone number. Storage also holds user-supplied API keys, source-backed company-research cache entries, verified official website identity links/reasons/confidence, Job Watch filter rules and schedules, deduplicated local job results, application statuses, and user notes. Verified website identities expire after 90 days, grounded credibility results after 30 days, and inconclusive findings after 24 hours. Users may optionally place the profile and provider credentials in the extension's AES-256-GCM encrypted local vault. The extension has no developer-operated backend and does not use storage for analytics or advertising.

## alarms justification

The alarms permission schedules user-created Job Watch tasks for a selected daily or weekly local time. An alarm only starts a saved PolyU Job Board search while Chrome is running. Missed alarms do not wake a sleeping or powered-off device; if the user enables catch-up, one missed task may run after the next Chrome startup. Alarms are not used for tracking, advertising, analytics, or unrelated background activity.

## notifications justification

The notifications permission shows one local system notification after a Job Watch run completes, stating how many jobs were found and how many are new. It also reports when a saved search needs attention because sign-in, verification, page loading, or reliable extraction failed. Clicking the notification opens the extension's local Job Watch page. Notifications do not contain CV text, API keys, passwords, or full job descriptions.

## activeTab justification

The activeTab permission is used only after the user opens the extension popup. It lets the popup inspect the currently active tab to report whether it is a PolyU sign-in page, a supported PolyU Job Board page, or an unrelated page. On a supported Job Board tab that was already open before installation or an extension update, the temporary grant also allows a one-time connection recovery. It is not used to monitor unrelated tabs or build browsing history.

## scripting justification

The scripting permission works with the user-triggered activeTab grant to verify that the packaged Job Board assistant is mounted and, when necessary, inject the packaged `content.js` once into an already-open supported tab after installation or update. It also runs a small isolated health probe that reads only the current URL and extension mount/error flags. Normal visits use the static manifest content script. No downloaded code, arbitrary user code, or remote script is executed.

## Host permission justification

`https://jobboard-sao.polyu.edu.hk/*` is required to inject the assistant into the signed-in PolyU Job Board, read visible job cards and user-selected job details, follow numeric job IDs, show filtering and AI ranking, and revisit the canonical job-list page in a non-active tab for Job Watch. Scheduled collection uses the browser's existing PolyU session, applies locally stored tag/keyword/location rules, stops on sign-in or verification challenges, and never stores PolyU credentials or cookies. `https://api.deepseek.com/*`, `https://api.openai.com/*`, and `https://generativelanguage.googleapis.com/*` are required only for requests to the provider selected and configured by the user: sanitized CV field extraction, consent-gated per-job analysis, natural-language search, and supported source-backed company research. Per-job analysis can be started manually or by an enabled Job Watch schedule, but only while the current versioned job-data consent notice is accepted. All requests use HTTPS.

## Remote code

Select: **No, I am not using remote code.**

Reason:

All executable JavaScript, dependencies, and the PDF worker are bundled in the uploaded extension package. No JavaScript, WebAssembly, module, or other executable logic is loaded from an external host. Network requests exchange authenticated PolyU page data or JSON/text with a user-selected AI API over HTTPS; responses are treated only as data and are never evaluated or executed as code.

## Data usage selections

Select:

- Personally identifiable information
- Authentication information
- Location
- Web history
- Website content

Do not select:

- Health information
- Financial and payment information
- Personal communications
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
