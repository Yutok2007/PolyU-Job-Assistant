# PolyU Job Assistant v1.0.0

> **Independent and unofficial / 獨立開發、非官方產品**
>
> PolyU Job Assistant is independently developed by Yutok0423 and is not affiliated with, endorsed by, or operated by The Hong Kong Polytechnic University.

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
