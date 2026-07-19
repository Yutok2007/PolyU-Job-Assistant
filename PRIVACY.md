# Privacy

The PolyU Job Intelligence Assistant is local-first.

- Student profile, preferences, provider selection, and API keys are stored in `chrome.storage.local`.
- Local extraction, scoring, ranking, and filtering do not contact an AI provider.
- Authenticated job details are sent only after the user accepts the current versioned consent notice and clicks **AI analyze**. Consent can be revoked in AI provider settings, which blocks further job-detail requests.
- AI matching sends one job per request. It omits the student's name, email address, and phone number, and includes only matching-related profile fields plus that job's extracted text.
- A natural-language query is sent only after the user clicks **Search current jobs**. If AI is unavailable, the extension falls back to local keyword matching.
- The extension does not collect analytics, run a remote backend, export API keys, or automatically submit applications.

The configured provider's own privacy and data-retention terms apply to explicit AI requests.
