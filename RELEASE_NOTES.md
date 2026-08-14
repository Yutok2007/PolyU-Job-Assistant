# PolyU Job Assistant v2.0.1

> **Independent and unofficial / 獨立開發、非官方產品**
>
> PolyU Job Assistant is independently developed and is not affiliated with, endorsed by, or operated by The Hong Kong Polytechnic University.

## English

### A clearer Job Watch workflow and more focused popup

Version 2.0.1 is a small usability and privacy-maintenance release. It keeps the v2.0.0 Gmail delivery architecture and permissions unchanged.

- Add an accessible, multilingual Job Watch guide with direct navigation to Create, Schedule, Gmail delivery, and Review.
- Add a compact four-stage Job Watch route bar with live task, Gmail, and result status.
- Remove the redundant fixed-source information card from Job Watch.
- Remove the duplicate Student Profile status card from the popup.
- Replace the connected-state square with a text-free brand mark whose layered, reduced-motion-aware thinking animation contracts to a point and expands again.
- Keep the current source tree and release package free of the maintainer's direct email address or test profile data; support continues through GitHub Issues.

## 繁體中文

### 更清晰的職位追蹤流程與更精簡的彈出視窗

v2.0.1 是小型易用性及私隱維護更新，沿用 v2.0.0 的 Gmail 傳送架構及權限，沒有新增權限。

- 新增支援三種語言及鍵盤操作的職位追蹤教學，可直接前往建立、排程、Gmail 傳送及清單檢視。
- 新增四階段流程列，顯示追蹤、Gmail 及職位結果狀態。
- 移除職位追蹤中重複的固定資料來源說明。
- 移除彈出視窗中重複的學生資料狀態卡。
- 連線成功標記改為無文字品牌圖形，以分層「思考」動畫收縮成點再舒展，並支援減少動態效果設定。
- 目前原始碼及發布 ZIP 不包含維護者的直接電郵地址或測試用個人資料；問題回報改由 GitHub Issues 處理。

---

# PolyU Job Assistant v2.0.0

> **Independent and unofficial / 獨立開發、非官方產品**
>
> PolyU Job Assistant is independently developed and is not affiliated with, endorsed by, or operated by The Hong Kong Polytechnic University.

## English

### Optional Gmail delivery for new Job Watch matches

Version 2.0.0 adds consent-gated email summaries without adding a developer-operated server. Users connect Gmail through Chrome Identity, choose a recipient, minimum final AI score, and maximum jobs per message, then enable delivery.

- Send only newly discovered jobs with completed final AI scores at or above the saved threshold.
- Sort the email by the same final AI ranking used by the local Job Watch list.
- Keep bounded local delivery receipts so the same result is not emailed repeatedly for one watch.
- Request only the Gmail `gmail.send` OAuth scope; never store a Gmail password or OAuth access token.
- Keep collection results when email delivery fails, and show the email problem separately.
- Require a separate, revocable Gmail data-transfer consent in addition to the existing AI job-data notice.

Gmail delivery uses a publisher-configured Google Cloud OAuth client tied to the final Chrome extension ID. The checked-in manifest contains the public OAuth client ID and Chrome Web Store public key required for this release; it contains no OAuth client secret. Gmail API access and any required public OAuth verification remain external release prerequisites.

## 繁體中文

### 為 Job Watch 新增職位提供可選 Gmail 推送

v2.0.0 加入需另行同意的電郵摘要，毋須開發者營運後端。使用者透過 Chrome Identity 連接 Gmail，設定收件電郵、最低最終 AI 評分及每封電郵最多職位數，然後自行啟用。

- 只傳送本次新增、已有完整最終 AI 評分且達到門檻的職位。
- 電郵使用與本機 Job Watch 清單相同的最終 AI 排名順序。
- 在本機保存有上限的投遞回執，避免同一追蹤重複傳送同一結果。
- 只要求 Gmail `gmail.send` OAuth 範圍；不儲存 Gmail 密碼或 OAuth 存取權杖。
- 電郵失敗不會刪除已成功擷取的本機職位，並會獨立顯示錯誤。
- 除現有 AI 職位資料聲明外，另設可撤回的 Gmail 資料傳送同意。

Gmail 推送使用與最終 Chrome 擴充功能 ID 綁定的發布者 Google Cloud OAuth 用戶端。已簽入的清單包含此版本所需的公開 OAuth Client ID 與 Chrome Web Store 公開金鑰，但不包含 OAuth Client Secret。Gmail API 啟用及所需的公開 OAuth 驗證仍屬外部發布前置條件。

---

# PolyU Job Assistant v1.1.0

> **Independent and unofficial / 獨立開發、非官方產品**
>
> PolyU Job Assistant is independently developed and is not affiliated with, endorsed by, or operated by The Hong Kong Polytechnic University.

## English

### Better multilingual matching with optional official programme context

Version 1.1.0 improves matching across English, Simplified Chinese, Traditional Chinese, and common discipline aliases. It also adds an optional, user-started research step that can use source-linked public PolyU programme information to clarify major relevance.

### What changed

- Normalize equivalent discipline, skill, job-title, and requirement concepts across supported languages while preserving the original CV and job wording for review.
- Add an official faculty/school → academic-unit → major selector with FENG and other PolyU abbreviations, dependent filtering, independent-school handling, and migration of existing department/major profiles.
- Treat common aliases such as electrical engineering and electric engineering as related concepts instead of relying only on exact text overlap.
- Let users optionally enter a PolyU programme code and academic year, then manually research the matching programme through OpenAI web search or Gemini Google Search grounding.
- Retain only citations from official HTTPS pages on `polyu.edu.hk` or its subdomains, excluding the authenticated Job Board; ambiguous or unresolved identities remain limited and do not influence matching.
- Use an exact, source-backed programme record only to improve major-relevance and title-prefilter context. Curriculum content never proves that a student completed a subject, took an elective, or possesses a listed skill.
- Reuse a verified programme result for up to 90 days and a limited result for up to 24 hours. Users can refresh or delete the local record at any time.
- Let Job Watch reuse a fresh existing programme record for local matching, but never start or refresh programme web research automatically.

### Privacy and consent

Official programme research starts only when the user requests it and the current versioned AI-data consent notice is accepted. The selected OpenAI or Gemini service receives the entered degree, major, department, optional programme code and academic year, interface language, and an extension-generated official-source search instruction. It does not receive CV text, grades, name, personal summary, email address, phone number, PolyU password, SSO cookie, session token, or verification code for this feature. DeepSeek remains available for supported non-web AI features but is not used for source-backed programme research.

This feature adds no Chrome host permission. Public PolyU pages are searched by the selected provider's grounded-search tool, and returned links are validated and handled as data rather than executable code.

### Experimental and potentially unstable

Programme identification, multilingual concept matching, authenticated extraction, AI analysis, company research, and Job Watch remain experimental. Programme pages and provider search results may be incomplete, outdated, ambiguous, or wrong. Users should review the cited official page and their own curriculum records before relying on a match.

## 繁體中文

### 更完善的多語言配對，並可選用理大官方課程資料

v1.1.0 改善英文、簡體中文、繁體中文及常見學科別名之間的配對，並加入由使用者手動啟動的可選研究步驟，以附有來源的理大公開課程資料協助判斷專業相關性。

### 更新內容

- 將支援語言中的同義學科、技能、職位名稱及要求概念標準化，同時保留原始履歷及職位文字供使用者核對。
- 加入官方「學院／獨立學院 → 學系／學院／學部 → 專業」選擇流程，顯示 FENG 等理大簡稱，支援逐級篩選、獨立學院及現有學系／專業資料遷移。
- 將 electrical engineering、electric engineering、電機工程及電氣工程等常見別名視為相關概念，不再只依賴完全相同的字詞。
- 使用者可選填理大課程編號及學年，然後手動透過 OpenAI 聯網搜尋或 Gemini Google Search grounding 查找對應課程。
- 只保留來自 `polyu.edu.hk` 或其子網域之官方 HTTPS 頁面的引用，並排除登入後 Job Board；身分含糊或無法確認時只會標示資料有限，不會影響配對。
- 只有身分完全確認且有官方來源的課程記錄，才可用於改善專業相關性及職位名稱預篩選。課程內容不代表學生已修讀某科、選修某課或掌握某項技能。
- 已核實的課程研究結果最多重用 90 日；資料有限的結果最多重用 24 小時。使用者可隨時重新整理或刪除本機記錄。
- Job Watch 可重用仍有效的現有課程記錄作本機配對，但永遠不會自動開始或重新整理課程聯網研究。

### 私隱與同意

只有在使用者主動要求，並已接受目前版本的 AI 資料同意聲明後，才會開始官方課程研究。所選 OpenAI 或 Gemini 服務會收到使用者填寫的學位、專業、學系、可選的課程編號及學年、介面語言，以及擴充功能產生的官方來源搜尋指令。此功能不會傳送履歷文字、成績、姓名、個人簡介、電郵地址、電話號碼、PolyU 密碼、SSO Cookie、Session Token 或驗證碼。DeepSeek 仍可用於受支援的非聯網 AI 功能，但不會用於附有來源的課程研究。

此功能不會新增 Chrome 主機權限。理大公開頁面由所選服務商的 grounded-search 工具搜尋；傳回的連結經驗證後只會作為資料處理，不會作為程式碼執行。

### 實驗性及可能不穩定

課程身分識別、多語言概念配對、登入後資料擷取、AI 分析、公司調查及 Job Watch 仍屬實驗性功能。課程頁面及服務商搜尋結果可能不完整、過時、含糊或錯誤；依賴配對結果前，請核對引用的官方頁面及自己的課程記錄。

---

# PolyU Job Assistant v1.0.0

> **Independent and unofficial / 獨立開發、非官方產品**
>
> PolyU Job Assistant is independently developed and is not affiliated with, endorsed by, or operated by The Hong Kong Polytechnic University.

## English

### A more focused, private way to review PolyU opportunities

Version 1.0.0 is the first public release of PolyU Job Assistant: a local-first Chrome extension for collecting, comparing, and ranking opportunities from the authenticated PolyU Job Board.

### Highlights

- Import PDF, DOCX, TXT, or Markdown CVs and keep only matching-related profile fields.
- Remove detected names, personal summaries, email addresses, and phone numbers before optional AI CV extraction.
- Scan Top 20, 50, 100, or a custom number of job titles before spending tokens on shortlisted details.
- Filter Graduate, Part-time, Temporary, Internship, and Work-on-Campus positions by their detected page tags.
- Verify numeric job IDs and titles before accepting authenticated job details.
- Rank jobs with transparent major, skill, interest, location, and availability factors.
- Optionally use DeepSeek, OpenAI, or Gemini with the user's own API key.
- Research company credibility with cautious, source-linked OpenAI or Gemini web grounding.
- Save daily or weekly Job Watch schedules, deduplicate results locally, receive Chrome notifications, and export CSV, JSON, or Markdown.
- Store profile and provider settings locally, with an optional AES-256-GCM encrypted vault.
- Use English, Simplified Chinese, or Traditional Chinese, with day, night, system, and sunrise/sunset appearance modes.
- Drag the on-page assistant to a convenient position and keep that position for the next visit.
- New high-contrast `PJ` identity designed to remain recognizable at 16–128 px.

### Privacy and consent

PolyU passwords, SSO cookies, session tokens, and verification codes are never stored or sent. Authenticated job details leave the device only after the current in-product consent notice is accepted and an AI analysis is started manually or by an enabled Job Watch schedule. Company names and rough locations are sent for web research only when that option is enabled.

### Experimental and potentially unstable

Authenticated extraction, AI analysis, company research, and Job Watch remain experimental. They depend on the current PolyU Job Board layout, an active browser-managed login, Chrome being open, network access, and third-party AI services. A sleeping or powered-off device is not awakened. Results may be incomplete or incorrect, so always verify requirements, deadlines, employer information, and cited sources on the original pages.

Automatic email summaries are not included in v1.0.0. Job Watch currently uses local storage and Chrome system notifications.

## 繁體中文

### 更專注、更私密地整理理大職位機會

v1.0.0 是 PolyU Job Assistant 的首個公開版本。這是一款本機優先的 Chrome 擴充功能，用於收集、比較及排序登入後 PolyU Job Board 上的職位機會。

### 主要功能

- 匯入 PDF、DOCX、TXT 或 Markdown 履歷，只保留與職位配對有關的資料。
- 在可選的 AI 履歷擷取前，先於本機移除偵測到的姓名、個人簡介、電郵地址及電話號碼。
- 先掃描 Top 20、50、100 或自訂數量的職位名稱，再對入選職位讀取詳情及使用 Token。
- 按頁面標籤篩選畢業生、兼職、臨時、實習及校內工作職位。
- 接受登入後職位詳情前，驗證數字職位 ID 及職位名稱。
- 按專業、技能、興趣、地點及可工作時間提供透明的職位評分。
- 可選擇使用自己的 DeepSeek、OpenAI 或 Gemini API 金鑰。
- 透過 OpenAI 或 Gemini 的有來源聯網搜尋，謹慎調查公司可信度。
- 儲存每日或每週 Job Watch 排程、在本機去重、接收 Chrome 通知，並匯出 CSV、JSON 或 Markdown。
- 個人資料及服務商設定預設儲存在本機，亦可啟用 AES-256-GCM 加密保險庫。
- 支援英文、簡體中文及繁體中文，以及日間、夜間、跟隨系統和日出／日落外觀模式。
- 可拖動頁面上的職位助手，並在下次開啟時保留位置。
- 全新的高對比 `PJ` 識別圖形，在 16–128 px 尺寸下仍保持清晰。

### 私隱與同意

擴充功能不會儲存或傳送 PolyU 密碼、SSO Cookie、Session Token 或驗證碼。只有在使用者接受目前版本的應用程式內同意聲明，並手動啟動 AI 分析或啟用 Job Watch 排程後，登入後職位詳情才會離開裝置。只有在使用者啟用公司聯網調查時，公司名稱及大概工作地點才會傳送至所選服務商。

### 實驗性及可能不穩定

登入後資料擷取、AI 分析、公司調查及 Job Watch 仍屬實驗性功能。它們依賴 PolyU Job Board 當前頁面結構、有效的瀏覽器登入狀態、Chrome 保持開啟、網絡連線及第三方 AI 服務。電腦休眠或關機時不會被喚醒。結果可能不完整或不準確；作出決定前，請在原始頁面核實職位要求、截止日期、僱主資料及引用來源。

v1.0.0 尚未提供自動電郵摘要；Job Watch 目前使用本機儲存及 Chrome 系統通知。
