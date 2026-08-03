import { useEffect, useMemo, useState } from "react";
import {
  canonicalizePolyuDegree,
  canonicalizePolyuDepartment,
  canonicalizePolyuFaculty,
  canonicalizePolyuMajor,
  polyuDepartmentBelongsToFaculty,
  polyuDepartmentForMajor,
  polyuDepartmentOptionsForFaculty,
  polyuDepartmentSelectOptionsForFaculty,
  polyuDegreeOptions,
  polyuFacultyForDepartment,
  polyuFacultyIsStandalone,
  polyuFacultyOptions,
  polyuMajorBelongsToDepartment,
  polyuMajorOptionsForDepartment,
  polyuMajorSelectOptionsForDepartment,
} from "../academicOptions";
import { hasCurrentJobDataConsent, setJobDataConsent } from "../aiConsent";
import { CvFileError, extractTextFromCv } from "../analysis/cvFile";
import { extractProfileLocally, mergeProfileExtraction } from "../analysis/cvProfile";
import { estimateGraduationYear } from "../analysis/graduationYear";
import { formatInternshipPeriodRange, parseInternshipPeriodRange } from "../analysis/internshipPeriod";
import { JOB_CATEGORY_ORDER } from "../analysis/jobCategories";
import { BrandIcon } from "../components/BrandIcon";
import { nextSolarTransition, parseSolarCoordinates, type ResolvedAppearance } from "../appearance";
import { createTranslator, jobCategoryLabel } from "../i18n";
import { createJobWatchTranslator } from "../jobWatch/i18n";
import { normalizeCollectionLimit, normalizeDetailAnalysisLimit } from "../preferences";
import { sanitizeCvTextForMatching } from "../profilePrivacy";
import { getPreferences, getStoredState, savePreferences, saveSensitiveState } from "../storage";
import { createVault, getVaultStatus, lockVault, unlockVault, type VaultStatus } from "../vault";
import { useResolvedAppearance } from "../useResolvedAppearance";
import { AboutPanel } from "./AboutPanel";
import { createAboutTranslator } from "./aboutI18n";
import { ApiHelpPanel } from "./ApiHelpPanel";
import { JobWatchPanel } from "./JobWatchPanel";
import { WelcomeDialog } from "./WelcomeDialog";
import { markOptionsWelcomeSeen, shouldShowOptionsWelcome } from "./welcomeState";
import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  DEFAULT_PROVIDER_SETTINGS,
  type Appearance,
  type AiProvider,
  type JobCategory,
  type Language,
  type Preferences,
  type ProgrammeKnowledge,
  type ProviderSettings,
  type StudentProfile,
} from "../types";

type Section = "profile" | "matching" | "ai" | "security" | "advanced" | "about";

export function sectionFromHash(hash: string): Section {
  const value = hash.replace(/^#/, "");
  return value === "matching"
    || value === "ai"
    || value === "security"
    || value === "advanced"
    || value === "about"
    ? value
    : "profile";
}

const listToText = (values: string[]): string => values.join(", ");
const textToList = (value: string): string[] => [...new Set(value.split(/[,;，；、\n]/).map((item) => item.trim()).filter(Boolean))];

export function localizeProfileAcademicFields(profile: StudentProfile, language: Language): StudentProfile {
  const major = canonicalizePolyuMajor(profile.major, language);
  let department = canonicalizePolyuDepartment(profile.department, language);
  let faculty = canonicalizePolyuFaculty(profile.faculty, language);
  const inferredDepartment = polyuDepartmentForMajor(major, language);
  if (inferredDepartment && (!department || !polyuMajorBelongsToDepartment(major, department))) {
    department = inferredDepartment;
  }
  const inferredFaculty = polyuFacultyForDepartment(department, language);
  if (inferredFaculty && (!faculty || !polyuDepartmentBelongsToFaculty(department, faculty))) {
    faculty = inferredFaculty;
  }
  return {
    ...profile,
    degree: canonicalizePolyuDegree(profile.degree, language),
    faculty,
    department,
    major,
  };
}

interface CvAiResponse {
  ok: boolean;
  profile?: Partial<StudentProfile>;
  error?: string;
}

export function App(): React.JSX.Element {
  const [section, setSection] = useState<Section>(() => sectionFromHash(window.location.hash));
  const [profile, setProfile] = useState<StudentProfile>(DEFAULT_PROFILE);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [providers, setProviders] = useState<ProviderSettings>(DEFAULT_PROVIDER_SETTINGS);
  const [programmeKnowledge, setProgrammeKnowledge] = useState<ProgrammeKnowledge | undefined>();
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [vaultStatus, setVaultStatus] = useState<VaultStatus | null>(null);
  const [vaultPassphrase, setVaultPassphrase] = useState("");
  const [vaultConfirm, setVaultConfirm] = useState("");
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState("");
  const [cvText, setCvText] = useState("");
  const [cvFileName, setCvFileName] = useState("");
  const [cvBusy, setCvBusy] = useState(false);
  const [cvStatus, setCvStatus] = useState("");
  const [cvError, setCvError] = useState("");
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  useEffect(() => {
    void (async () => {
      const [storedPreferences, currentVaultStatus] = await Promise.all([getPreferences(), getVaultStatus()]);
      setPreferences(storedPreferences);
      setVaultStatus(currentVaultStatus);
      if (!currentVaultStatus.exists || currentVaultStatus.unlocked) {
        try {
          const state = await getStoredState();
          setProfile(localizeProfileAcademicFields(state.profile, state.preferences.language));
          setPreferences(state.preferences);
          setProviders(state.providers);
          setProgrammeKnowledge(state.programmeKnowledge);
        } catch {
          setVaultStatus({ exists: true, unlocked: false });
        }
      }
    })();
  }, []);

  useEffect(() => {
    void shouldShowOptionsWelcome()
      .then(setWelcomeOpen)
      .catch(() => setWelcomeOpen(true));
  }, []);

  useEffect(() => {
    const updateSection = () => setSection(sectionFromHash(window.location.hash));
    window.addEventListener("hashchange", updateSection);
    return () => window.removeEventListener("hashchange", updateSection);
  }, []);

  const completeness = useMemo(() => {
    const checks = [
      profile.major || profile.degree, profile.yearOfStudy,
      profile.skills.length, profile.education.length, profile.internshipExperiences.length || profile.projects.length,
      profile.interestedFields.length, profile.internshipPeriod, profile.preferredLocations.length, profile.careerInterests.length,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [profile]);
  const facultyOptions = useMemo(
    () => polyuFacultyOptions(preferences.language),
    [preferences.language],
  );
  const departmentOptions = useMemo(
    () => polyuDepartmentSelectOptionsForFaculty(profile.faculty, preferences.language),
    [preferences.language, profile.faculty],
  );
  const majorOptions = useMemo(
    () => polyuMajorSelectOptionsForDepartment(profile.department, preferences.language),
    [preferences.language, profile.department],
  );
  const internshipPeriodRange = useMemo(
    () => parseInternshipPeriodRange(profile.internshipPeriod),
    [profile.internshipPeriod],
  );
  const t = createTranslator(preferences.language);
  const resolvedAppearance = useResolvedAppearance(preferences);
  const solarCoordinates = parseSolarCoordinates(preferences.solarLatitude, preferences.solarLongitude);
  const solarTransition = solarCoordinates
    ? nextSolarTransition(solarCoordinates.latitude, solarCoordinates.longitude)
    : null;
  const solarStatus = solarCoordinates
    ? [
        t("solarCurrent", { theme: resolvedAppearance === "dark" ? t("themeDark") : t("themeLight") }),
        solarTransition
          ? t("solarNext", {
              event: solarTransition.kind === "sunrise" ? t("solarSunrise") : t("solarSunset"),
              time: new Intl.DateTimeFormat(preferences.language, {
                dateStyle: "short",
                timeStyle: "short",
              }).format(solarTransition.at),
            })
          : "",
      ].filter(Boolean).join(" · ")
    : t("solarInvalid");
  const currentYear = new Date().getFullYear();
  const estimatedGraduationYear = estimateGraduationYear(profile.yearOfStudy, currentYear);
  const jobDataConsent = hasCurrentJobDataConsent(providers);
  const extensionVersion = chrome.runtime.getManifest().version;

  useEffect(() => {
    document.documentElement.lang = preferences.language;
    document.documentElement.dataset.theme = resolvedAppearance;
    document.documentElement.style.colorScheme = resolvedAppearance;
    document.title = t("extensionName");
  }, [preferences.language, resolvedAppearance, t]);

  function updateAppearance(appearance: Appearance): void {
    const nextPreferences = { ...preferences, appearance };
    setPreferences(nextPreferences);
    void savePreferences(nextPreferences);
  }

  function updateLanguage(language: Language, saveImmediately = false): void {
    const nextPreferences = { ...preferences, language };
    setPreferences(nextPreferences);
    setProfile((current) => localizeProfileAcademicFields(current, language));
    if (saveImmediately) void savePreferences(nextPreferences);
  }

  function updateFaculty(faculty: string): void {
    setProfile((current) => {
      const departments = polyuDepartmentOptionsForFaculty(faculty, preferences.language);
      const currentDepartment = current.department
        && polyuDepartmentBelongsToFaculty(current.department, faculty)
        ? canonicalizePolyuDepartment(current.department, preferences.language)
        : "";
      const department = polyuFacultyIsStandalone(faculty)
        ? departments[0] || ""
        : currentDepartment;
      return {
        ...current,
        faculty,
        department,
        major: current.major && department && polyuMajorBelongsToDepartment(current.major, department)
          ? canonicalizePolyuMajor(current.major, preferences.language)
          : "",
      };
    });
  }

  function updateDepartment(department: string): void {
    setProfile((current) => ({
      ...current,
      department,
      major: current.major && polyuMajorBelongsToDepartment(current.major, department)
        ? canonicalizePolyuMajor(current.major, preferences.language)
        : "",
    }));
  }

  function updateInternshipStart(start: string): void {
    setProfile((current) => {
      const currentRange = parseInternshipPeriodRange(current.internshipPeriod);
      const end = currentRange.end && currentRange.end >= start ? currentRange.end : "";
      return { ...current, internshipPeriod: formatInternshipPeriodRange(start, end) };
    });
  }

  function updateInternshipEnd(end: string): void {
    setProfile((current) => {
      const currentRange = parseInternshipPeriodRange(current.internshipPeriod);
      return {
        ...current,
        internshipPeriod: formatInternshipPeriodRange(currentRange.start, end >= currentRange.start ? end : ""),
      };
    });
  }

  function updateSolarCoordinate(field: "solarLatitude" | "solarLongitude", value: string): void {
    const nextPreferences = { ...preferences, [field]: value };
    setPreferences(nextPreferences);
    void savePreferences(nextPreferences);
  }

  function setProfileList(key: keyof Pick<StudentProfile, "skills" | "education" | "internshipExperiences" | "projects" | "certifications" | "languages" | "interestedFields" | "preferredLocations" | "careerInterests">, value: string): void {
    setProfile((current) => ({ ...current, [key]: textToList(value) }));
  }

  function updateProvider(field: "apiKey" | "model" | "webSearchModel", value: string): void {
    const selected = providers.selected;
    setProviders((current) => ({
      ...current,
      [selected]: { ...current[selected], [field]: value },
    }));
  }

  function toggleTargetJobCategory(category: JobCategory): void {
    setProfile((current) => ({
      ...current,
      targetJobCategories: current.targetJobCategories.includes(category)
        ? current.targetJobCategories.filter((value) => value !== category)
        : [...current.targetJobCategories, category],
    }));
  }

  async function saveAll(): Promise<void> {
    setSaving(true);
    setStatus("");
    try {
      await Promise.all([saveSensitiveState(profile, providers, programmeKnowledge), savePreferences(preferences)]);
      setStatus(t("savedLocally"));
      window.setTimeout(() => setStatus(""), 2500);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateVault(): Promise<void> {
    setVaultError("");
    if (vaultPassphrase.length < 12) {
      setVaultError(t("passphraseShort"));
      return;
    }
    if (vaultPassphrase !== vaultConfirm) {
      setVaultError(t("passphrasesMismatch"));
      return;
    }
    setVaultBusy(true);
    try {
      await createVault(vaultPassphrase, { profile, providers, programmeKnowledge });
      setVaultStatus({ exists: true, unlocked: true });
      setVaultPassphrase("");
      setVaultConfirm("");
      setStatus(t("vaultCreated"));
    } catch (error) {
      setVaultError(error instanceof Error ? error.message : t("vaultCreateFailed"));
    } finally {
      setVaultBusy(false);
    }
  }

  async function handleUnlockVault(): Promise<void> {
    setVaultError("");
    setVaultBusy(true);
    try {
      const payload = await unlockVault(vaultPassphrase);
      setProfile(localizeProfileAcademicFields(payload.profile, preferences.language));
      setProviders(payload.providers);
      setProgrammeKnowledge(payload.programmeKnowledge);
      setVaultStatus({ exists: true, unlocked: true });
      setVaultPassphrase("");
    } catch {
      setVaultError(t("vaultWrongPassphrase"));
    } finally {
      setVaultBusy(false);
    }
  }

  async function handleLockVault(): Promise<void> {
    await lockVault();
    setVaultStatus({ exists: true, unlocked: false });
    setVaultPassphrase("");
    setVaultError("");
  }

  async function handleCvUpload(file: File): Promise<void> {
    setCvBusy(true);
    setCvError("");
    setCvStatus(t("cvReading"));
    try {
      const text = await extractTextFromCv(file);
      const localExtraction = extractProfileLocally(text, preferences.language);
      setCvText(text);
      setCvFileName(file.name);
      setProfile((current) => localizeProfileAcademicFields(
        mergeProfileExtraction(current, localExtraction, true),
        preferences.language,
      ));
      setCvStatus(t("cvLocalExtracted", { count: text.length }));
    } catch (error) {
      const key = error instanceof CvFileError
        ? error.code === "too-large" ? "cvTooLarge" : error.code === "unsupported" ? "cvUnsupported" : "cvTextTooShort"
        : "cvParseFailed";
      setCvError(t(key));
      setCvStatus("");
    } finally {
      setCvBusy(false);
    }
  }

  async function handleAiCvExtraction(): Promise<void> {
    if (!cvText) return;
    setCvBusy(true);
    setCvError("");
    setCvStatus(t("cvExtractingAi"));
    try {
      const response = await chrome.runtime.sendMessage({
        type: "AI_PARSE_CV",
        cvText: sanitizeCvTextForMatching(cvText),
      }) as CvAiResponse;
      if (!response.ok || !response.profile) throw new Error(response.error || t("cvParseFailed"));
      setProfile((current) => localizeProfileAcademicFields(
        mergeProfileExtraction(current, response.profile || {}, true),
        preferences.language,
      ));
      setCvStatus(t("cvAiExtracted"));
    } catch (error) {
      setCvError(error instanceof Error ? error.message : t("cvParseFailed"));
      setCvStatus("");
    } finally {
      setCvBusy(false);
    }
  }

  async function dismissWelcome(startWithProfile = false): Promise<void> {
    setWelcomeOpen(false);
    try {
      await markOptionsWelcomeSeen();
    } catch {
      // The guide can still be dismissed if local extension storage is temporarily unavailable.
    }
    if (startWithProfile) {
      setSection("profile");
      window.location.hash = "profile";
    }
  }

  if (vaultStatus?.exists && !vaultStatus.unlocked) {
    return (
      <div className="vault-gate-page" data-theme={resolvedAppearance}>
        <PolyUGeometry compact />
        <div className="vault-gate-top">
          <div className="brand"><BrandIcon className="brand-mark" /><div><p className="brand-name">{t("extensionName")}</p><p className="brand-sub">{t("localFirstIntelligence")}</p></div></div>
          <div className="gate-controls">
            <ThemeSwitch
              appearance={preferences.appearance}
              resolvedAppearance={resolvedAppearance}
              label={t("appearance")}
              lightLabel={t("themeLight")}
              darkLabel={t("themeDark")}
              systemLabel={t("themeSystem")}
              solarLabel={t("themeSolar")}
              onChange={updateAppearance}
              compact
            />
            <label className="gate-language"><span>{t("language")}</span><select value={preferences.language} onChange={(event) => updateLanguage(event.target.value as Language, true)}><option value="en">English</option><option value="zh-CN">简体中文</option><option value="zh-TW">繁體中文</option></select></label>
          </div>
        </div>
        <form className="vault-gate-card" onSubmit={(event) => { event.preventDefault(); void handleUnlockVault(); }}>
          <span className="vault-icon" aria-hidden="true">◆</span>
          <p className="eyebrow">{t("vaultTitle")}</p>
          <h1>{t("vaultLockedTitle")}</h1>
          <p className="vault-copy">{t("vaultLockedBody")}</p>
          <label className="field"><span className="field-label">{t("vaultPassphrase")}</span><input type="password" value={vaultPassphrase} onChange={(event) => setVaultPassphrase(event.target.value)} autoComplete="current-password" autoFocus /></label>
          {vaultError && <p className="vault-error" role="alert">{vaultError}</p>}
          <button className="button vault-primary" type="submit" disabled={vaultBusy || !vaultPassphrase}>{vaultBusy ? t("unlocking") : t("unlockVault")}</button>
          <p className="vault-protection">{t("vaultProtects")}</p>
        </form>
      </div>
    );
  }

  return (
    <div className="app-shell" data-theme={resolvedAppearance}>
      <header className="hero">
        <div className="hero-inner">
          <div className="brand">
            <BrandIcon className="brand-mark" />
            <div><p className="brand-name">{t("extensionName")}</p><p className="brand-sub">{t("localFirstIntelligence")}</p></div>
          </div>
          <div className="hero-copy">
            <p className="eyebrow">{t("profileHeroEyebrow")}</p>
            <h1>{t("profileHeroTitle")}</h1>
            <p className="lede">{t("profileHeroLede")}</p>
          </div>
        </div>
        <PolyUGeometry />
      </header>
      <main className="main">
        <div className="workspace">
          <aside className="sidebar">
            <label className="language-picker"><span>{t("language")}</span><select value={preferences.language} onChange={(event) => updateLanguage(event.target.value as Language)}><option value="en">English</option><option value="zh-CN">简体中文</option><option value="zh-TW">繁體中文</option></select></label>
            <ThemeSwitch
              appearance={preferences.appearance}
              resolvedAppearance={resolvedAppearance}
              label={t("appearance")}
              lightLabel={t("themeLight")}
              darkLabel={t("themeDark")}
              systemLabel={t("themeSystem")}
              solarLabel={t("themeSolar")}
              solarCoordinatesLabel={t("solarCoordinates")}
              latitudeLabel={t("solarLatitude")}
              longitudeLabel={t("solarLongitude")}
              solarHelp={t("solarHelp")}
              solarStatus={solarStatus}
              latitude={preferences.solarLatitude}
              longitude={preferences.solarLongitude}
              onCoordinateChange={updateSolarCoordinate}
              onChange={updateAppearance}
            />
            <NavButton active={section === "profile"} icon="◎" label={t("navProfile")} onClick={() => setSection("profile")} />
            <NavButton active={section === "matching"} icon="≋" label={t("navMatching")} onClick={() => setSection("matching")} />
            <NavButton
              active={section === "ai"}
              icon="✦"
              label={t("navAi")}
              attention={!jobDataConsent}
              attentionLabel={t("jobDataConsentTitle")}
              onClick={() => setSection("ai")}
            />
            <NavButton active={section === "security"} icon="◆" label={t("navSecurity")} onClick={() => setSection("security")} />
            <NavButton active={section === "advanced"} icon="⌁" label={createJobWatchTranslator(preferences.language)("nav")} onClick={() => setSection("advanced")} />
            <NavButton active={section === "about"} icon="i" label={createAboutTranslator(preferences.language)("nav")} onClick={() => setSection("about")} />
          </aside>
          <section className="content">
            {section === "profile" && (
              <>
                <div className="section-head">
                  <div><h2>{t("profileTitle")}</h2><p className="section-description">{t("profileDescription")}</p></div>
                  <div className="progress-ring" style={{ "--progress": `${completeness}%` } as React.CSSProperties}><span>{completeness}%</span></div>
                </div>
                <div className="cv-import-card">
                  <div className="cv-import-copy"><span className="cv-step">1</span><div><h3>{t("cvImportTitle")}</h3><p>{t("cvImportBody")}</p></div></div>
                  <div className="cv-actions">
                    <label className={`button file-button ${cvBusy ? "disabled" : ""}`}><input type="file" accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" disabled={cvBusy} onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ""; if (file) void handleCvUpload(file); }} />{cvBusy && !cvText ? t("cvReading") : t("chooseCv")}</label>
                    <button className="button secondary-button" type="button" disabled={cvBusy || !cvText} onClick={() => void handleAiCvExtraction()}>{cvBusy && cvText ? t("cvExtractingAi") : t("cvExtractAi")}</button>
                  </div>
                  <p className="cv-supported">{t("cvSupported")}</p>
                  {cvFileName && <p className="cv-file"><strong>{cvFileName}</strong><span>{cvStatus}</span></p>}
                  {cvError && <p className="vault-error" role="alert">{cvError}</p>}
                  <p className="cv-privacy">{t("cvPrivacy")}</p>
                </div>
                <div className="form-grid">
                  <Field label={t("degree")} help={t("degreeHelp")}>
                    <select value={profile.degree} onChange={(e) => setProfile({ ...profile, degree: e.target.value })}>
                      <option value="">{t("degreePlaceholder")}</option>
                      {polyuDegreeOptions(preferences.language).map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </Field>
                  <Field label={t("facultySchool")} help={t("facultySelectHelp")}>
                    <select value={profile.faculty} onChange={(e) => updateFaculty(e.target.value)}>
                      <option value="">{t("facultyPlaceholder")}</option>
                      {facultyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </Field>
                  <Field label={t("department")} help={t("departmentSelectHelp")}>
                    <select
                      value={profile.department}
                      onChange={(e) => updateDepartment(e.target.value)}
                      disabled={!profile.faculty || polyuFacultyIsStandalone(profile.faculty)}
                    >
                      <option value="">{profile.faculty ? t("departmentPlaceholder") : t("selectFacultyFirst")}</option>
                      {departmentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </Field>
                  <Field label={t("majorProgramme")} help={t("majorSelectHelp")}>
                    <select
                      value={profile.major}
                      onChange={(e) => setProfile({ ...profile, major: e.target.value })}
                      disabled={!profile.department || majorOptions.length === 0}
                    >
                      <option value="">{profile.department ? t("majorPlaceholder") : t("selectDepartmentFirst")}</option>
                      {majorOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </Field>
                  <Field label={t("yearOfStudy")}><select value={profile.yearOfStudy} onChange={(e) => setProfile({ ...profile, yearOfStudy: e.target.value })}><option value="">{t("selectYear")}</option><option value="Year 1">{t("year1")}</option><option value="Year 2">{t("year2")}</option><option value="Year 3">{t("year3")}</option><option value="Year 4">{t("year4")}</option><option value="Year 5+">{t("year5")}</option><option value="Postgraduate">{t("postgraduate")}</option><option value="Fresh graduate">{t("freshGraduate")}</option></select></Field>
                  <Field label={t("graduationYear")} help={t("graduationYearHelp", { year: currentYear })}><input type="text" value={estimatedGraduationYear} readOnly placeholder={t("graduationYearPending")} /></Field>
                  <Field label={t("internshipPeriod")} full help={t("internshipPeriodHelp")}>
                    <div className="internship-month-range">
                      <label className="internship-month-control">
                        <span>{t("internshipStartMonth")}</span>
                        <input type="month" value={internshipPeriodRange.start} onChange={(event) => updateInternshipStart(event.target.value)} />
                      </label>
                      <span className="internship-month-arrow" aria-hidden="true">→</span>
                      <label className="internship-month-control">
                        <span>{t("internshipEndMonth")}</span>
                        <input
                          type="month"
                          min={internshipPeriodRange.start || undefined}
                          value={internshipPeriodRange.end}
                          disabled={!internshipPeriodRange.start}
                          onChange={(event) => updateInternshipEnd(event.target.value)}
                        />
                      </label>
                    </div>
                  </Field>
                  <div className="divider" />
                  <Field label={t("skills")} full emphasis help={t("skillsHelp")}><textarea value={listToText(profile.skills)} onChange={(e) => setProfileList("skills", e.target.value)} placeholder={t("skillsPlaceholder")} /></Field>
                  <Field label={t("education")} full help={t("listHelp")}><textarea value={listToText(profile.education)} onChange={(e) => setProfileList("education", e.target.value)} /></Field>
                  <Field label={t("experience")} full emphasis help={t("listHelp")}><textarea value={listToText(profile.internshipExperiences)} onChange={(e) => setProfileList("internshipExperiences", e.target.value)} /></Field>
                  <Field label={t("projects")} full emphasis help={t("listHelp")}><textarea value={listToText(profile.projects)} onChange={(e) => setProfileList("projects", e.target.value)} /></Field>
                  <Field label={t("certifications")}><input type="text" value={listToText(profile.certifications)} onChange={(e) => setProfileList("certifications", e.target.value)} /></Field>
                  <Field label={t("languages")}><input type="text" value={listToText(profile.languages)} onChange={(e) => setProfileList("languages", e.target.value)} /></Field>
                  <Field label={t("interestedFields")} full><textarea value={listToText(profile.interestedFields)} onChange={(e) => setProfileList("interestedFields", e.target.value)} placeholder={t("interestedPlaceholder")} /></Field>
                  <Field label={t("preferredLocations")}><input type="text" value={listToText(profile.preferredLocations)} onChange={(e) => setProfileList("preferredLocations", e.target.value)} placeholder={t("locationsPlaceholder")} /></Field>
                  <Field label={t("careerInterests")}><input type="text" value={listToText(profile.careerInterests)} onChange={(e) => setProfileList("careerInterests", e.target.value)} placeholder={t("careerPlaceholder")} /></Field>
                </div>
              </>
            )}
            {section === "matching" && (
              <>
                <div className="section-head"><div><h2>{t("matchingTitle")}</h2><p className="section-description">{t("matchingDescription")}</p></div></div>
                <div className="settings-stack">
                  <div className="settings-card switch-row">
                    <div><h3>{t("hideLowTitle")}</h3><p>{t("hideLowBody")}</p></div>
                    <label className="switch"><input type="checkbox" checked={preferences.filteringEnabled} onChange={(e) => setPreferences({ ...preferences, filteringEnabled: e.target.checked })} /><span className="slider" /></label>
                  </div>
                  <div className="settings-card">
                    <h3>{t("minimumTitle")}</h3><p>{t("minimumBody")}</p>
                    <div className="range-row"><input type="range" min="0" max="90" step="5" value={preferences.hideThreshold} onChange={(e) => setPreferences({ ...preferences, hideThreshold: Number(e.target.value) })} /><span className="range-value">{preferences.hideThreshold}%</span></div>
                  </div>
                  <div className="settings-card switch-row">
                    <div><h3>{t("showInfoTitle")}</h3><p>{t("showInfoBody")}</p></div>
                    <label className="switch"><input type="checkbox" checked={preferences.showMatchBadges} onChange={(e) => setPreferences({ ...preferences, showMatchBadges: e.target.checked })} /><span className="slider" /></label>
                  </div>
                  <div className="settings-card">
                    <h3>{t("collectionLimitTitle")}</h3><p>{t("collectionLimitBody")}</p>
                    <div className="collection-limit-row">
                      <select
                        aria-label={t("collectionLimitTitle")}
                        value={[20, 50, 100].includes(preferences.collectionLimit) ? String(preferences.collectionLimit) : "custom"}
                        onChange={(event) => {
                          const collectionLimit = event.target.value === "custom" ? 75 : Number(event.target.value);
                          setPreferences({
                            ...preferences,
                            collectionLimit,
                            detailAnalysisLimit: normalizeDetailAnalysisLimit(preferences.detailAnalysisLimit, collectionLimit),
                          });
                        }}
                      >
                        <option value="20">Top 20</option>
                        <option value="50">Top 50</option>
                        <option value="100">Top 100</option>
                        <option value="custom">{t("collectionCustom")}</option>
                      </select>
                      {![20, 50, 100].includes(preferences.collectionLimit) && (
                        <input
                          className="collection-custom-input"
                          type="number"
                          min="1"
                          max="200"
                          value={preferences.collectionLimit}
                          aria-label={t("collectionCustom")}
                          onChange={(event) => {
                            const collectionLimit = normalizeCollectionLimit(event.target.value);
                            setPreferences({
                              ...preferences,
                              collectionLimit,
                              detailAnalysisLimit: normalizeDetailAnalysisLimit(preferences.detailAnalysisLimit, collectionLimit),
                            });
                          }}
                        />
                      )}
                    </div>
                    <span className="settings-help">{t("collectionLimitHelp")}</span>
                    <div className="prefilter-limit-row">
                      <label htmlFor="detail-analysis-limit"><strong>{t("detailAnalysisLimitTitle")}</strong><span>{t("detailAnalysisLimitBody")}</span></label>
                      <input
                        id="detail-analysis-limit"
                        className="collection-custom-input"
                        type="number"
                        min="1"
                        max={preferences.collectionLimit}
                        value={preferences.detailAnalysisLimit}
                        aria-label={t("detailAnalysisLimitTitle")}
                        onChange={(event) => setPreferences({
                          ...preferences,
                          detailAnalysisLimit: normalizeDetailAnalysisLimit(event.target.value, preferences.collectionLimit),
                        })}
                      />
                    </div>
                    <span className="settings-help">{t("titlePrefilterFormula")}</span>
                  </div>
                  <div className="settings-card">
                    <h3>{t("jobCategoryTarget")}</h3><p>{t("jobCategoryTargetHelp")}</p>
                    <div className="choice-grid">
                      {JOB_CATEGORY_ORDER.map((category) => <label className={`choice-chip ${profile.targetJobCategories.includes(category) ? "selected" : ""}`} key={category}><input type="checkbox" checked={profile.targetJobCategories.includes(category)} onChange={() => toggleTargetJobCategory(category)} />{jobCategoryLabel(category, t)}</label>)}
                    </div>
                  </div>
                </div>
              </>
            )}
            {section === "ai" && (
              <>
                <div className="section-head"><div><h2>{t("aiProvidersTitle")}</h2><p className="section-description">{t("aiProvidersDescription")}</p></div></div>
                <ApiHelpPanel language={preferences.language} selectedProvider={providers.selected} />
                <div className="provider-tabs">
                  {(["deepseek", "openai", "gemini"] as AiProvider[]).map((provider) => <button type="button" key={provider} className={`provider-tab ${providers.selected === provider ? "active" : ""}`} onClick={() => { setProviders({ ...providers, selected: provider }); setShowKey(false); }}>{provider === "openai" ? "OpenAI" : provider[0].toUpperCase() + provider.slice(1)}</button>)}
                </div>
                <div className="settings-card switch-row company-research-setting">
                  <div><h3>{t("companyResearchSettingTitle")}</h3><p>{t("companyResearchSettingBody")}</p></div>
                  <label className="switch"><input type="checkbox" checked={providers.companyResearchEnabled} onChange={(event) => setProviders({ ...providers, companyResearchEnabled: event.target.checked })} /><span className="slider" /></label>
                </div>
                <div className={`api-consent ${jobDataConsent ? "agreed" : "required"}`}>
                  <div><strong>{t("jobDataConsentTitle")}</strong><p id="job-data-consent-description">{t("jobDataConsentDetail")}</p></div>
                  <label className="api-consent-check">
                    <input
                      type="checkbox"
                      checked={jobDataConsent}
                      aria-describedby="job-data-consent-description"
                      onChange={(event) => setProviders((current) => setJobDataConsent(current, event.target.checked))}
                    />
                    <span>{t("jobDataConsentStatement")}</span>
                  </label>
                </div>
                <div className="form-grid">
                  <Field label={t("apiKey")} full>
                    <div className="key-row"><input disabled={!jobDataConsent} type={showKey ? "text" : "password"} value={providers[providers.selected].apiKey} onChange={(e) => updateProvider("apiKey", e.target.value)} placeholder={jobDataConsent ? t("apiKeyPlaceholder") : t("jobDataConsentBeforeApi")} autoComplete="off" /><button className="reveal" type="button" disabled={!jobDataConsent} onClick={() => setShowKey(!showKey)}>{showKey ? t("hide") : t("show")}</button></div>
                  </Field>
                  <Field label={t("model")} full help={t("modelHelp")}><input disabled={!jobDataConsent} type="text" value={providers[providers.selected].model} onChange={(e) => updateProvider("model", e.target.value)} /></Field>
                  {providers.selected !== "deepseek" && (
                    <Field label={t("companyResearchModel")} full help={t("companyResearchModelHelp")}><input disabled={!jobDataConsent || !providers.companyResearchEnabled} type="text" value={providers[providers.selected].webSearchModel} onChange={(e) => updateProvider("webSearchModel", e.target.value)} /></Field>
                  )}
                </div>
                {providers.selected === "deepseek" && <div className="provider-warning">{t("companyResearchDeepSeekUnsupported")}</div>}
                <div className="provider-note">{t("providerPrivacy")}</div>
              </>
            )}
            {section === "security" && (
              <>
                <div className="section-head"><div><h2>{t("vaultTitle")}</h2><p className="section-description">{t("vaultDescription")}</p></div></div>
                {!vaultStatus?.exists ? (
                  <div className="settings-card vault-card">
                    <div className="security-status pending"><span className="security-dot" /><div><h3>{t("vaultNotEnabledTitle")}</h3><p>{t("vaultNotEnabledBody")}</p></div></div>
                    <div className="form-grid">
                      <Field label={t("vaultPassphrase")} help={t("passphraseHelp")}><input type="password" value={vaultPassphrase} onChange={(event) => setVaultPassphrase(event.target.value)} autoComplete="new-password" /></Field>
                      <Field label={t("confirmPassphrase")}><input type="password" value={vaultConfirm} onChange={(event) => setVaultConfirm(event.target.value)} autoComplete="new-password" /></Field>
                    </div>
                    {vaultError && <p className="vault-error" role="alert">{vaultError}</p>}
                    <p className="vault-protection">{t("vaultProtects")}</p>
                    <p className="vault-protection">{t("vaultMigration")}</p>
                    <div className="vault-actions"><button className="button" type="button" disabled={vaultBusy} onClick={() => void handleCreateVault()}>{vaultBusy ? t("encrypting") : t("createVault")}</button></div>
                  </div>
                ) : (
                  <div className="settings-card vault-card">
                    <div className="security-status protected"><span className="security-dot" /><div><h3>{t("vaultUnlockedTitle")}</h3><p>{t("vaultUnlockedBody")}</p></div></div>
                    <p className="vault-protection">{t("vaultProtects")}</p>
                    <div className="vault-actions"><button className="button secondary-button" type="button" onClick={() => void handleLockVault()}>{t("lockVault")}</button></div>
                  </div>
                )}
              </>
            )}
            {section === "advanced" && (
              <JobWatchPanel language={preferences.language} targetJobCategories={profile.targetJobCategories} />
            )}
            {section === "about" && (
              <AboutPanel
                language={preferences.language}
                version={extensionVersion}
                onOpenWelcome={() => setWelcomeOpen(true)}
              />
            )}
            {section !== "advanced" && section !== "about" && <div className="save-bar"><span className="status">{status}</span><button className="button" type="button" disabled={saving} onClick={() => void saveAll()}>{saving ? t("saving") : t("saveSettings")}</button></div>}
          </section>
        </div>
      </main>
      {welcomeOpen && (
        <WelcomeDialog
          language={preferences.language}
          onClose={() => void dismissWelcome()}
          onStart={() => void dismissWelcome(true)}
        />
      )}
    </div>
  );
}

export function NavButton({
  active,
  icon,
  label,
  attention = false,
  attentionLabel,
  onClick,
}: {
  active: boolean;
  icon: string;
  label: string;
  attention?: boolean;
  attentionLabel?: string;
  onClick: () => void;
}): React.JSX.Element {
  return (
    <button
      className={`nav-button ${active ? "active" : ""}`}
      type="button"
      aria-label={attention && attentionLabel ? `${label} · ${attentionLabel}` : label}
      title={attention ? attentionLabel : undefined}
      onClick={onClick}
    >
      <span className="nav-icon" aria-hidden="true">{icon}</span>
      <span className="nav-label">
        {label}
        {attention && <span className="nav-attention-dot" aria-hidden="true" />}
      </span>
    </button>
  );
}

function Field({ label, help, full, emphasis, children }: { label: string; help?: string; full?: boolean; emphasis?: boolean; children: React.ReactNode }): React.JSX.Element {
  return <div className={`field ${full ? "full" : ""} ${emphasis ? "evidence-field" : ""}`}><span className="field-label">{label}</span>{children}{help && <span className="help">{help}</span>}</div>;
}

function ThemeSwitch({
  appearance,
  resolvedAppearance,
  label,
  lightLabel,
  darkLabel,
  systemLabel,
  solarLabel,
  solarCoordinatesLabel,
  latitudeLabel,
  longitudeLabel,
  solarHelp,
  solarStatus,
  latitude = "",
  longitude = "",
  compact = false,
  onCoordinateChange,
  onChange,
}: {
  appearance: Appearance;
  resolvedAppearance: ResolvedAppearance;
  label: string;
  lightLabel: string;
  darkLabel: string;
  systemLabel: string;
  solarLabel: string;
  solarCoordinatesLabel?: string;
  latitudeLabel?: string;
  longitudeLabel?: string;
  solarHelp?: string;
  solarStatus?: string;
  latitude?: string;
  longitude?: string;
  compact?: boolean;
  onCoordinateChange?: (field: "solarLatitude" | "solarLongitude", value: string) => void;
  onChange: (appearance: Appearance) => void;
}): React.JSX.Element {
  const options: Array<{ value: Appearance; icon: string; label: string }> = [
    { value: "light", icon: "☼", label: lightLabel },
    { value: "dark", icon: "◐", label: darkLabel },
    { value: "system", icon: "◒", label: systemLabel },
    { value: "solar", icon: "◉", label: solarLabel },
  ];
  return (
    <div className={`theme-picker ${compact ? "compact" : ""}`} role="group" aria-label={label}>
      {!compact && <span className="theme-picker-label">{label}</span>}
      <div className="theme-options">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={appearance === option.value ? "active" : ""}
            aria-label={option.label}
            aria-pressed={appearance === option.value}
            title={compact ? option.label : undefined}
            onClick={() => onChange(option.value)}
          >
            <span aria-hidden="true">{option.icon}</span>{!compact && option.label}
          </button>
        ))}
      </div>
      {!compact && appearance === "solar" && onCoordinateChange && (
        <div className="solar-theme-settings" aria-label={solarCoordinatesLabel}>
          <div className="solar-coordinate-grid">
            <label>
              <span>{latitudeLabel}</span>
              <input
                type="text"
                inputMode="decimal"
                value={latitude}
                placeholder="22.3193"
                aria-invalid={!parseSolarCoordinates(latitude, longitude)}
                onChange={(event) => onCoordinateChange("solarLatitude", event.target.value)}
              />
            </label>
            <label>
              <span>{longitudeLabel}</span>
              <input
                type="text"
                inputMode="decimal"
                value={longitude}
                placeholder="114.1694"
                aria-invalid={!parseSolarCoordinates(latitude, longitude)}
                onChange={(event) => onCoordinateChange("solarLongitude", event.target.value)}
              />
            </label>
          </div>
          <p className={`solar-theme-status ${parseSolarCoordinates(latitude, longitude) ? "" : "invalid"}`}>
            <span className={`solar-theme-orbit ${resolvedAppearance}`} aria-hidden="true" />
            {solarStatus}
          </p>
          <p className="solar-theme-help">{solarHelp}</p>
        </div>
      )}
    </div>
  );
}

function PolyUGeometry({ compact = false }: { compact?: boolean }): React.JSX.Element {
  return (
    <svg
      className={`polyu-geometry ${compact ? "compact" : ""}`}
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path className="geometry-secondary" d="M90 18 162 90 90 162 18 90 90 18Z" />
      <path className="geometry-primary" d="M36 62H58V40M144 62H122V40M144 118H122V140M36 118H58V140" />
      <path className="geometry-shadow" d="M94 42 142 90 94 138 46 90 94 42Z" />
      <path className="geometry-core" d="M90 38 142 90 90 142 38 90 90 38Z" />
      <path className="geometry-glyph geometry-glyph-p" d="M68 117V66H86C104 66 105 91 86 91H68" />
      <path className="geometry-glyph geometry-glyph-j" d="M103 66H119V105C119 122 98 126 92 112" />
    </svg>
  );
}
