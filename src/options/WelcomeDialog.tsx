import { useEffect, useRef } from "react";
import { BrandIcon } from "../components/BrandIcon";
import type { Language } from "../types";
import { createWelcomeTranslator } from "./welcomeI18n";

interface WelcomeDialogProps {
  language: Language;
  onClose: () => void;
  onStart: () => void;
}

export function WelcomeDialog({ language, onClose, onStart }: WelcomeDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDivElement>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const t = createWelcomeTranslator(language);
  const steps = [
    [t("step1Code"), t("step1Title"), t("step1Body")],
    [t("step2Code"), t("step2Title"), t("step2Body")],
    [t("step3Code"), t("step3Title"), t("step3Body")],
    [t("step4Code"), t("step4Title"), t("step4Body")],
    [t("step5Code"), t("step5Title"), t("step5Body")],
    [t("step6Code"), t("step6Title"), t("step6Body")],
  ];

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    startButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(
        "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
      )];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  return (
    <div
      className="welcome-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="welcome-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        aria-describedby="welcome-intro"
      >
        <button className="welcome-close" type="button" aria-label={t("closeLabel")} onClick={onClose}>×</button>

        <aside className="welcome-identity">
          <BrandIcon className="welcome-brand-mark" />
          <p className="welcome-code">{t("localCode")}</p>
          <h3>{t("localTitle")}</h3>
          <p>{t("localBody")}</p>
          <div className="welcome-account-boundary">
            <span>{t("privacyLabel")}</span>
            <p>{t("privacyBody")}</p>
          </div>
        </aside>

        <section className="welcome-content">
          <header className="welcome-heading">
            <p className="welcome-eyebrow">{t("eyebrow")}</p>
            <h2 id="welcome-title">{t("title")}</h2>
            <p id="welcome-intro">{t("intro")}</p>
          </header>

          <ol className="welcome-route" aria-label={t("routeLabel")}>
            {steps.map(([code, title, body], index) => (
              <li className="welcome-step" key={code}>
                <span className="welcome-step-index" aria-hidden="true"><b>{index + 1}</b></span>
                <div>
                  <p className="welcome-step-code">{code}</p>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ol>

          <footer className="welcome-actions">
            <p>{t("reopenHint")}</p>
            <div>
              <button className="welcome-secondary" type="button" onClick={onClose}>{t("laterButton")}</button>
              <button ref={startButtonRef} className="welcome-primary" type="button" onClick={onStart}>{t("startButton")} <span aria-hidden="true">→</span></button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}
