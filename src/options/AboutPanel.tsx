import { BrandIcon } from "../components/BrandIcon";
import type { Language } from "../types";
import { createAboutTranslator } from "./aboutI18n";

interface AboutPanelProps {
  language: Language;
  version: string;
  onOpenWelcome?: () => void;
}

export function AboutPanel({ language, version, onOpenWelcome = () => undefined }: AboutPanelProps): React.JSX.Element {
  const t = createAboutTranslator(language);
  const principles = [
    ["LOCAL", t("localTitle"), t("localBody")],
    ["CONSENT", t("consentTitle"), t("consentBody")],
    ["EVIDENCE", t("evidenceTitle"), t("evidenceBody")],
    ["STATUS", t("unofficialTitle"), t("unofficialBody")],
  ];
  const retentionRows = [
    [t("retentionProfileLabel"), t("retentionProfileValue")],
    [t("retentionCvLabel"), t("retentionCvValue")],
    [t("retentionResearchLabel"), t("retentionResearchValue")],
    [t("retentionWatchLabel"), t("retentionWatchValue")],
  ];

  return (
    <div className="about-page">
      <section className="about-hero">
        <div className="about-hero-copy">
          <p className="about-eyebrow">{t("eyebrow")}</p>
          <h2>{t("title")}</h2>
          <p>{t("description")}</p>
        </div>
        <div className="about-identity">
          <BrandIcon className="about-brand-mark" />
          <span>{t("versionLabel")}</span>
          <strong>v{version}</strong>
          <small>{t("independentStatus")}</small>
        </div>
      </section>

      <section className="about-principles" aria-label={t("eyebrow")}>
        {principles.map(([code, title, body]) => (
          <article key={code}>
            <span>{code}</span>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </section>

      <div className="about-grid">
        <article className="about-card about-card-privacy">
          <p className="about-card-code">{t("privacyCode")}</p>
          <h3>{t("privacyTitle")}</h3>
          <p className="about-card-intro">{t("privacyIntro")}</p>
          <ul>
            <li>{t("privacyProfile")}</li>
            <li>{t("privacyCv")}</li>
            <li>{t("privacyAuth")}</li>
            <li>{t("privacyStorage")}</li>
          </ul>
        </article>

        <article className="about-card">
          <p className="about-card-code">{t("aiCode")}</p>
          <h3>{t("aiTitle")}</h3>
          <p className="about-card-intro">{t("aiIntro")}</p>
          <ul>
            <li>{t("aiConsent")}</li>
            <li>{t("aiPerJob")}</li>
            <li>{t("aiCompany")}</li>
            <li>{t("aiRevoke")}</li>
          </ul>
        </article>

        <article className="about-card">
          <p className="about-card-code">{t("retentionCode")}</p>
          <h3>{t("retentionTitle")}</h3>
          <dl className="about-retention">
            {retentionRows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </article>

        <article className="about-card">
          <p className="about-card-code">{t("limitsCode")}</p>
          <h3>{t("limitsTitle")}</h3>
          <ul>
            <li>{t("limitsReliability")}</li>
            <li>{t("limitsWatch")}</li>
            <li>{t("limitsApply")}</li>
            <li>{t("limitsAccuracy")}</li>
          </ul>
        </article>
      </div>

      <section className="about-support">
        <div className="about-support-copy">
          <p className="about-card-code">{t("supportCode")}</p>
          <h3>{t("supportTitle")}</h3>
          <p>{t("supportBody")}</p>
        </div>
        <div className="about-support-actions">
          <button className="about-support-link about-support-button" type="button" onClick={onOpenWelcome}>
            <span aria-hidden="true">?</span>
            <strong>{t("supportGuide")}</strong>
            <small>{t("supportGuideHint")}</small>
          </button>
          <a
            className="about-support-link primary"
            href="https://github.com/yutok0423gh/PolyU-Job-Assistant/issues/new"
            target="_blank"
            rel="noreferrer"
          >
            <span aria-hidden="true">＠</span>
            <strong>{t("supportEmail")}</strong>
            <small>{t("supportEmailHint")}</small>
          </a>
          <a
            className="about-support-link"
              href="https://github.com/yutok0423gh/PolyU-Job-Assistant"
            target="_blank"
            rel="noreferrer"
          >
            <span aria-hidden="true">☆</span>
            <strong>{t("supportGithub")}</strong>
            <small>{t("supportGithubHint")}</small>
          </a>
        </div>
      </section>

      <p className="about-footer">{t("footer")}</p>
    </div>
  );
}
