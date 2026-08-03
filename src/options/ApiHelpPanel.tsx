import type { AiProvider, Language } from "../types";
import { createApiHelpTranslator } from "./apiHelpI18n";

export const API_PROVIDER_LINKS = {
  deepseek: {
    create: "https://platform.deepseek.com/api_keys",
    guide: "https://api-docs.deepseek.com/api/deepseek-api/",
  },
  openai: {
    create: "https://platform.openai.com/api-keys",
    guide: "https://help.openai.com/en/articles/4936850-how-to-create-and-use-an-api-key",
  },
  gemini: {
    create: "https://aistudio.google.com/app/apikey",
    guide: "https://ai.google.dev/gemini-api/docs/api-key",
  },
} as const satisfies Record<AiProvider, { create: string; guide: string }>;

interface ApiHelpPanelProps {
  language: Language;
  selectedProvider: AiProvider;
}

export function ApiHelpPanel({ language, selectedProvider }: ApiHelpPanelProps): React.JSX.Element {
  const t = createApiHelpTranslator(language);
  const flows = [
    [t("flowExtensionCode"), t("flowExtensionTitle"), t("flowExtensionBody")],
    [t("flowKeyCode"), t("flowKeyTitle"), t("flowKeyBody")],
    [t("flowProviderCode"), t("flowProviderTitle"), t("flowProviderBody")],
  ];
  const providers: Array<{ id: AiProvider; name: string; body: string }> = [
    { id: "deepseek", name: "DeepSeek", body: t("deepseekBody") },
    { id: "openai", name: "OpenAI", body: t("openaiBody") },
    { id: "gemini", name: "Gemini", body: t("geminiBody") },
  ];

  return (
    <details className="api-help">
      <summary>
        <span className="api-help-question" aria-hidden="true">?</span>
        <span className="api-help-summary-copy">
          <strong>{t("summary")}</strong>
          <small>{t("summaryHint")}</small>
        </span>
        <span className="api-help-chevron" aria-hidden="true">⌄</span>
      </summary>

      <div className="api-help-body">
        <header className="api-help-heading">
          <p>{t("eyebrow")}</p>
          <h3>{t("title")}</h3>
          <span>{t("intro")}</span>
        </header>

        <div className="api-help-flow" aria-label={t("title")}>
          {flows.map(([code, title, body], index) => (
            <article key={code}>
              <div className="api-help-flow-head">
                <span>{index + 1}</span>
                <p>{code}</p>
              </div>
              <h4>{title}</h4>
              <p>{body}</p>
            </article>
          ))}
        </div>

        <section className="api-help-provider-section">
          <div className="api-help-provider-heading">
            <h4>{t("chooseTitle")}</h4>
            <p>{t("chooseBody")}</p>
          </div>
          <div className="api-help-providers">
            {providers.map((provider) => (
              <article className={selectedProvider === provider.id ? "selected" : ""} key={provider.id}>
                <div className="api-help-provider-name">
                  <h5>{provider.name}</h5>
                  {selectedProvider === provider.id && <span>{t("selected")}</span>}
                </div>
                <p>{provider.body}</p>
                <div className="api-help-provider-links">
                  <a href={API_PROVIDER_LINKS[provider.id].create} target="_blank" rel="noreferrer">{t("createKey")} <span aria-hidden="true">↗</span></a>
                  <a href={API_PROVIDER_LINKS[provider.id].guide} target="_blank" rel="noreferrer">{t("officialGuide")} <span aria-hidden="true">↗</span></a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="api-help-safety">
          <h4>{t("safetyTitle")}</h4>
          <ul>
            <li>{t("safetyKey")}</li>
            <li>{t("safetyCost")}</li>
            <li>{t("safetyVault")}</li>
            <li>{t("safetyOptional")}</li>
          </ul>
        </section>
      </div>
    </details>
  );
}
