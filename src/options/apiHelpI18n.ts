import type { Language } from "../types";

const en = {
  summary: "New to APIs? Read the two-minute guide",
  summaryHint: "Plain-language introduction · official links",
  eyebrow: "API / BEFORE YOU CONNECT",
  title: "An API is a controlled bridge—not another PolyU login.",
  intro: "It lets this extension ask the AI provider you choose to analyze permitted information. Your API key proves that the request belongs to your provider account, so that provider's quota, billing, privacy, and retention terms apply.",
  flowExtensionCode: "01 / EXTENSION",
  flowExtensionTitle: "Prepares the request",
  flowExtensionBody: "Local matching works first. Only an AI feature you authorize prepares matching fields and a retained job's extracted details.",
  flowKeyCode: "02 / API KEY",
  flowKeyTitle: "Authorizes your account",
  flowKeyBody: "Create this private credential on the provider's official site. It is not your PolyU password and should never be shared publicly.",
  flowProviderCode: "03 / PROVIDER",
  flowProviderTitle: "Returns the analysis",
  flowProviderBody: "The selected service processes the request and returns a result. Availability, limits, and charges are controlled by that provider.",
  chooseTitle: "Choose one provider",
  chooseBody: "You only need one. Create a key on the official site, copy it once, return here, accept the data notice, paste the key, and save settings.",
  selected: "Selected",
  createKey: "Create or manage key",
  officialGuide: "Official guide",
  deepseekBody: "Job analysis is supported. Source-backed company web research remains neutral in this extension.",
  openaiBody: "Supports job analysis and source-backed company research when a compatible web-search model is configured.",
  geminiBody: "Supports job analysis and source-backed company research when Google Search grounding is configured.",
  safetyTitle: "Before pasting a key",
  safetyKey: "Treat an API key like a password. Never email it, publish it, or place it in a CV.",
  safetyCost: "A key may be free to create, but API usage may have quotas or charges. Check the provider's current terms before use.",
  safetyVault: "The extension has no bundled API credit. Enable the encrypted vault under Security if you want local at-rest protection for saved keys.",
  safetyOptional: "AI remains optional. Without a key or consent, local profile matching and filtering continue to work and no new job-detail request is sent to an AI provider.",
} as const;

type ApiHelpKey = keyof typeof en;

const zhCN: Record<ApiHelpKey, string> = {
  summary: "第一次接触 API？点击查看两分钟说明",
  summaryHint: "通俗简介 · 官方链接",
  eyebrow: "API / 连接之前",
  title: "API 是一座受控的桥梁，不是另一个理大登录入口。",
  intro: "它让扩展向您选择的 AI 服务商发送获准的分析请求。API 密钥用于证明请求属于您的服务商账号，因此该服务商的额度、计费、隐私和资料保留条款会适用。",
  flowExtensionCode: "01 / 扩展",
  flowExtensionTitle: "准备请求",
  flowExtensionBody: "系统会先进行本地匹配。只有您授权的 AI 功能才会整理匹配资料和一个保留职位的提取详情。",
  flowKeyCode: "02 / API 密钥",
  flowKeyTitle: "授权您的账号",
  flowKeyBody: "请在服务商官方网站创建这项私密凭据。它不是理大密码，也不应公开分享。",
  flowProviderCode: "03 / 服务商",
  flowProviderTitle: "返回分析结果",
  flowProviderBody: "所选服务会处理请求并返回结果；可用范围、额度和费用均由该服务商决定。",
  chooseTitle: "选择一个服务商",
  chooseBody: "只需选择一家。在官方网站创建密钥并复制，返回这里接受资料声明，粘贴密钥，然后保存设置。",
  selected: "当前选择",
  createKey: "创建或管理密钥",
  officialGuide: "官方说明",
  deepseekBody: "支持职位分析；本扩展中的有来源公司联网调查仍保持中性。",
  openaiBody: "支持职位分析；正确配置兼容的联网搜索模型后，可进行有来源公司调查。",
  geminiBody: "支持职位分析；正确配置 Google Search grounding 后，可进行有来源公司调查。",
  safetyTitle: "粘贴密钥之前",
  safetyKey: "请像保护密码一样保护 API 密钥。不要通过邮件发送、公开发布或写入 CV。",
  safetyCost: "创建密钥可能免费，但 API 使用可能受额度限制或产生费用。使用前请核对服务商的当前条款。",
  safetyVault: "扩展不附送 API 额度。如需保护本地静态保存的密钥，可在“安全”中启用加密保险库。",
  safetyOptional: "AI 始终是可选功能。没有密钥或没有同意时，本地资料匹配和筛选仍可使用，也不会向 AI 服务商发出新的职位详情请求。",
};

const zhTW: Record<ApiHelpKey, string> = {
  summary: "第一次接觸 API？點擊查看兩分鐘說明",
  summaryHint: "通俗簡介 · 官方連結",
  eyebrow: "API / 連接之前",
  title: "API 是一座受控的橋樑，不是另一個理大登入入口。",
  intro: "它讓擴充功能向您選擇的 AI 服務商傳送獲准的分析要求。API 金鑰用於證明要求屬於您的服務商帳戶，因此該服務商的配額、計費、私隱及資料保留條款會適用。",
  flowExtensionCode: "01 / 擴充功能",
  flowExtensionTitle: "準備要求",
  flowExtensionBody: "系統會先進行本機配對。只有您授權的 AI 功能才會整理配對資料和一個保留職位的擷取詳情。",
  flowKeyCode: "02 / API 金鑰",
  flowKeyTitle: "授權您的帳戶",
  flowKeyBody: "請在服務商官方網站建立這項私密憑證。它不是理大密碼，也不應公開分享。",
  flowProviderCode: "03 / 服務商",
  flowProviderTitle: "傳回分析結果",
  flowProviderBody: "所選服務會處理要求並傳回結果；可用範圍、配額及費用均由該服務商決定。",
  chooseTitle: "選擇一個服務商",
  chooseBody: "只需選擇一家。在官方網站建立金鑰並複製，返回這裡接受資料聲明，貼上金鑰，然後儲存設定。",
  selected: "目前選擇",
  createKey: "建立或管理金鑰",
  officialGuide: "官方說明",
  deepseekBody: "支援職位分析；本擴充功能中的附來源公司聯網調查仍保持中性。",
  openaiBody: "支援職位分析；正確設定相容的聯網搜尋模型後，可進行附來源公司調查。",
  geminiBody: "支援職位分析；正確設定 Google Search grounding 後，可進行附來源公司調查。",
  safetyTitle: "貼上金鑰之前",
  safetyKey: "請像保護密碼一樣保護 API 金鑰。不要透過電郵傳送、公開發佈或寫入 CV。",
  safetyCost: "建立金鑰可能免費，但 API 使用可能受配額限制或產生費用。使用前請核對服務商的目前條款。",
  safetyVault: "擴充功能不附送 API 額度。如需保護本機靜態儲存的金鑰，可在「安全」中啟用加密保險庫。",
  safetyOptional: "AI 始終是可選功能。沒有金鑰或沒有同意時，本機資料配對及篩選仍可使用，也不會向 AI 服務商發出新的職位詳情要求。",
};

const dictionaries: Record<Language, Record<ApiHelpKey, string>> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};

export type ApiHelpTranslate = (key: ApiHelpKey) => string;

export function createApiHelpTranslator(language: Language): ApiHelpTranslate {
  return (key) => dictionaries[language][key] || en[key];
}
