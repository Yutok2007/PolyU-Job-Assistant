import { useMemo, useState } from "react";
import { hasCurrentJobDataConsent } from "../aiConsent";
import type { Translate } from "../i18n";
import {
  programmeKnowledgeIsFresh,
  programmeKnowledgeMatchesProfile,
} from "../programmeKnowledge";
import { saveProgrammeKnowledge, saveSensitiveState } from "../storage";
import type {
  Language,
  ProgrammeKnowledge,
  ProviderSettings,
  StudentProfile,
} from "../types";

type ProgrammeProfileField = "programmeCode" | "programmeAcademicYear";

interface ProgrammeResearchCardProps {
  language: Language;
  profile: StudentProfile;
  providers: ProviderSettings;
  knowledge?: ProgrammeKnowledge;
  t: Translate;
  onProfileFieldChange: (field: ProgrammeProfileField, value: string) => void;
  onKnowledgeChange: (knowledge?: ProgrammeKnowledge) => void;
  onOpenAiSettings: () => void;
}

interface ProgrammeResearchResponse {
  ok: boolean;
  result?: ProgrammeKnowledge;
  error?: string;
}

type ProgrammeTranslationKey = Parameters<Translate>[0];

export function ProgrammeResearchCard({
  language,
  profile,
  providers,
  knowledge,
  t,
  onProfileFieldChange,
  onKnowledgeChange,
  onOpenAiSettings,
}: ProgrammeResearchCardProps): React.JSX.Element {
  const tr = (key: string, params?: Record<string, string | number>): string => (
    t(key as ProgrammeTranslationKey, params)
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const hasIdentity = Boolean(profile.major.trim() || profile.programmeCode.trim());
  const providerSupported = providers.selected === "openai" || providers.selected === "gemini";
  const providerConfigured = Boolean(
    providers[providers.selected].apiKey.trim()
    && providers[providers.selected].webSearchModel.trim(),
  );
  const consentCurrent = hasCurrentJobDataConsent(providers);
  const knowledgeMatches = programmeKnowledgeMatchesProfile(knowledge, profile);
  const knowledgeFresh = Boolean(knowledge && knowledgeMatches && programmeKnowledgeIsFresh(knowledge));
  const knowledgeStale = Boolean(knowledge && !knowledgeFresh);
  const canResearch = hasIdentity && providerSupported && providerConfigured && consentCurrent && !busy;

  const status = useMemo(() => {
    if (busy) return { tone: "busy", text: tr("programmeResearchProgress") };
    if (error) return { tone: "error", text: error };
    if (knowledgeStale) return { tone: "stale", text: tr("programmeResearchStale") };
    if (knowledge) {
      if (knowledge.identityStatus === "ambiguous") {
        return { tone: "limited", text: tr("programmeResearchAmbiguous") };
      }
      if (knowledge.identityStatus === "exact" && knowledge.status === "researched") {
        return { tone: "verified", text: tr("programmeResearchVerified") };
      }
      return { tone: "limited", text: tr("programmeResearchLimited") };
    }
    if (!hasIdentity) return { tone: "awaiting", text: tr("programmeResearchMissingInput") };
    if (!providerSupported) return { tone: "awaiting", text: tr("programmeResearchUnsupported") };
    if (!providerConfigured || !consentCurrent) {
      return { tone: "awaiting", text: tr("programmeResearchAwaitingAuthorization") };
    }
    return { tone: "ready", text: tr("programmeResearchDescription") };
  }, [busy, error, knowledge, knowledgeStale, hasIdentity, providerSupported, providerConfigured, consentCurrent]);

  const combinedCurriculum = useMemo(() => {
    if (!knowledge) return [];
    return [...new Set([...knowledge.coreDomains, ...knowledge.curriculumExposure])].slice(0, 12);
  }, [knowledge]);

  async function research(force: boolean): Promise<void> {
    if (!canResearch) return;
    setBusy(true);
    setError("");
    try {
      await saveSensitiveState(profile, providers, knowledge);
      const response = await chrome.runtime.sendMessage({
        type: "AI_RESEARCH_PROGRAMME",
        profile: {
          degree: profile.degree,
          major: profile.major,
          programmeCode: profile.programmeCode,
          programmeAcademicYear: profile.programmeAcademicYear,
          department: profile.department,
        },
        force,
      }) as ProgrammeResearchResponse;
      if (!response.ok || !response.result) {
        throw new Error(response.error || tr("programmeResearchFailed"));
      }
      await saveProgrammeKnowledge(response.result);
      onKnowledgeChange(response.result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("programmeResearchFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function removeKnowledge(): Promise<void> {
    if (!knowledge || !window.confirm(tr("programmeResearchDeleteConfirm"))) return;
    setBusy(true);
    setError("");
    try {
      await saveProgrammeKnowledge(undefined);
      onKnowledgeChange(undefined);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("programmeResearchFailed"));
    } finally {
      setBusy(false);
    }
  }

  const researchedTimestamp = knowledge?.researchedAt ? Date.parse(knowledge.researchedAt) : Number.NaN;
  const researchedAt = Number.isFinite(researchedTimestamp)
    ? new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(researchedTimestamp)
    : "";

  return (
    <section className={`programme-research-card ${knowledgeStale ? "is-stale" : ""}`} aria-labelledby="programme-research-title">
      <div className="programme-research-main">
        <header className="programme-research-heading">
          <span className="programme-research-mark" aria-hidden="true"><i /><i /><i /></span>
          <div>
            <h3 id="programme-research-title">{tr("programmeResearchTitle")}</h3>
            <p>{tr("programmeResearchDescription")}</p>
          </div>
        </header>

        <div className="programme-research-fields">
          <label>
            <span>{tr("programmeCode")}</span>
            <input
              type="text"
              value={profile.programmeCode}
              placeholder={tr("programmeCodePlaceholder")}
              autoComplete="off"
              onChange={(event) => onProfileFieldChange("programmeCode", event.target.value)}
            />
            <small>{tr("programmeCodeHelp")}</small>
          </label>
          <label>
            <span>{tr("programmeAcademicYear")}</span>
            <input
              type="text"
              value={profile.programmeAcademicYear}
              placeholder={tr("programmeAcademicYearPlaceholder")}
              autoComplete="off"
              onChange={(event) => onProfileFieldChange("programmeAcademicYear", event.target.value)}
            />
            <small>{tr("programmeAcademicYearHelp")}</small>
          </label>
        </div>

        <div className="programme-research-actions">
          <button
            className="button"
            type="button"
            disabled={!canResearch}
            onClick={() => void research(Boolean(knowledge))}
          >
            {busy
              ? tr("programmeResearchProgress")
              : knowledge ? tr("programmeResearchRefresh") : tr("programmeResearchStart")}
          </button>
          {(!providerSupported || !providerConfigured || !consentCurrent) && (
            <button className="button secondary-button" type="button" onClick={onOpenAiSettings}>
              {tr("programmeResearchConfigureAi")}
            </button>
          )}
          {knowledge && (
            <button
              className="text-button programme-research-delete"
              type="button"
              disabled={busy}
              onClick={() => void removeKnowledge()}
            >
              {tr("programmeResearchDelete")}
            </button>
          )}
        </div>

        <p className={`programme-research-status ${status.tone}`} role={status.tone === "error" ? "alert" : "status"} aria-live="polite">
          <span aria-hidden="true" />
          {status.text}
        </p>

        {knowledge && (
          <div className="programme-research-summary">
            <div className="programme-research-title-row">
              <div>
                <h4>{knowledge.programmeName || profile.major}</h4>
                <p>{knowledge.summary}</p>
              </div>
              {knowledge.cached && <span className="programme-research-badge">{tr("programmeResearchCached")}</span>}
            </div>

            {combinedCurriculum.length > 0 && (
              <div className="programme-research-cluster">
                <strong>{tr("programmeResearchCoreDomains")}</strong>
                <div className="programme-research-tags">
                  {combinedCurriculum.map((item) => <span key={item}>{item}</span>)}
                </div>
              </div>
            )}
            {knowledge.coreSubjects.length > 0 && (
              <div className="programme-research-cluster">
                <strong>{tr("programmeResearchCoreSubjects")}</strong>
                <div className="programme-research-tags subdued">
                  {knowledge.coreSubjects.slice(0, 12).map((item) => <span key={item}>{item}</span>)}
                </div>
              </div>
            )}
            {knowledge.careerAreas.length > 0 && (
              <div className="programme-research-cluster">
                <strong>{tr("programmeResearchCareerAreas")}</strong>
                <div className="programme-research-tags subdued">
                  {knowledge.careerAreas.slice(0, 10).map((item) => <span key={item}>{item}</span>)}
                </div>
              </div>
            )}
            <p className="programme-research-caution">{tr("programmeResearchCurriculumCaution")}</p>
          </div>
        )}
      </div>

      <aside className="programme-research-evidence" aria-label={tr("programmeResearchSources")}>
        <div className="programme-research-evidence-head">
          <span>{tr("programmeResearchSources")}</span>
          {knowledge && <strong>{knowledge.sources.length.toString().padStart(2, "0")}</strong>}
        </div>
        {knowledge ? (
          <>
            <dl className="programme-research-meta">
              {knowledge.programmeCode && <><dt>{tr("programmeCode")}</dt><dd>{knowledge.programmeCode}</dd></>}
              {knowledge.academicYear && <><dt>{tr("programmeAcademicYear")}</dt><dd>{knowledge.academicYear}</dd></>}
              <dt>{tr("programmeResearchConfidence")}</dt>
              <dd className="programme-research-confidence"><span style={{ "--confidence": `${knowledge.confidence}%` } as React.CSSProperties} />{knowledge.confidence}%</dd>
              {researchedAt && <><dt>{tr("programmeResearchUpdatedAt")}</dt><dd>{researchedAt}</dd></>}
            </dl>
            {knowledge.sources.length > 0 ? (
              <ol className="programme-research-sources">
                {knowledge.sources.map((source, index) => (
                  <li key={`${source.url}-${index}`}>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="programme-research-empty">{tr("programmeResearchNoSources")}</p>
            )}
          </>
        ) : (
          <p className="programme-research-empty">{tr("programmeResearchNoSources")}</p>
        )}
      </aside>
    </section>
  );
}
