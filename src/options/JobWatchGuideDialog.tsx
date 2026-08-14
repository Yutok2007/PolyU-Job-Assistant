import { useEffect, useRef } from "react";
import type { Language } from "../types";

export type JobWatchGuideTarget = "create" | "schedule" | "delivery" | "review";

interface GuideCopy {
  openGuide: string;
  routeLabel: string;
  closeLabel: string;
  eyebrow: string;
  title: string;
  intro: string;
  steps: Array<{
    target: JobWatchGuideTarget;
    code: string;
    shortTitle: string;
    title: string;
    body: string;
  }>;
  boundariesTitle: string;
  boundaries: string[];
  later: string;
  start: string;
}

const COPY: Record<Language, GuideCopy> = {
  en: {
    openGuide: "How to use Job Watch",
    routeLabel: "Job Watch workflow",
    closeLabel: "Close Job Watch guide",
    eyebrow: "JOB WATCH · QUICK GUIDE",
    title: "From saved rules to a ranked inbox.",
    intro: "Set up one watch in four steps. The extension collects and ranks opportunities; it never submits an application for you.",
    steps: [
      { target: "create", code: "01 · FILTER", shortTitle: "Create", title: "Choose what should count", body: "Name the watch, use your profile job types or select your own, then add optional keywords and locations." },
      { target: "schedule", code: "02 · RUN", shortTitle: "Schedule", title: "Save and run while signed in", body: "Choose daily or weekly timing. Chrome must be running and your PolyU Job Board session must still be valid." },
      { target: "delivery", code: "03 · DELIVER", shortTitle: "Email", title: "Add Gmail only if you want it", body: "Connect Gmail, choose a score threshold, and accept the separate delivery consent. Email is optional." },
      { target: "review", code: "04 · REVIEW", shortTitle: "Review", title: "Work through the local shortlist", body: "Filter the AI-ranked list, save notes, update application status, or export selected results." },
    ],
    boundariesTitle: "Before the first run",
    boundaries: [
      "Keep Chrome open and confirm that the PolyU job list is visible after sign-in.",
      "AI scoring requires the current AI data consent; only shortlisted job details are sent to the provider you selected.",
      "Gmail delivery has separate consent and sends summaries only. It never sends applications or stores your Gmail password.",
    ],
    later: "Close",
    start: "Set up a watch",
  },
  "zh-CN": {
    openGuide: "如何使用职位追踪",
    routeLabel: "职位追踪流程",
    closeLabel: "关闭职位追踪指南",
    eyebrow: "职位追踪 · 快速指南",
    title: "从保存规则，到获得排好序的职位清单。",
    intro: "只需四步即可建立追踪。扩展负责采集和排序，但绝不会代替你提交职位申请。",
    steps: [
      { target: "create", code: "01 · 筛选", shortTitle: "创建", title: "选择哪些职位值得保留", body: "填写追踪名称，使用学生资料中的职位类型或自行选择，再按需要添加关键词和地点。" },
      { target: "schedule", code: "02 · 执行", shortTitle: "计划", title: "保存，并在登录有效时运行", body: "选择每日或每周执行。Chrome 必须保持运行，PolyU 职位平台登录状态也必须有效。" },
      { target: "delivery", code: "03 · 投递", shortTitle: "邮件", title: "需要时才连接 Gmail", body: "连接 Gmail、设置最低分数，并接受独立的邮件投递同意。此功能完全可选。" },
      { target: "review", code: "04 · 查看", shortTitle: "清单", title: "处理保存在本地的候选职位", body: "筛选 AI 排名清单、保存备注、更新申请状态，或导出所选结果。" },
    ],
    boundariesTitle: "首次运行前请确认",
    boundaries: [
      "保持 Chrome 开启，并确认登录后可以看到 PolyU 职位列表。",
      "AI 评分需要接受当前 AI 数据声明；只会把候选职位详情发送给你所选择的服务商。",
      "Gmail 投递需要单独同意，只发送职位摘要；不会自动申请，也不会保存 Gmail 密码。",
    ],
    later: "关闭",
    start: "开始建立追踪",
  },
  "zh-TW": {
    openGuide: "如何使用職位追蹤",
    routeLabel: "職位追蹤流程",
    closeLabel: "關閉職位追蹤指南",
    eyebrow: "職位追蹤 · 快速指南",
    title: "由儲存規則，到取得排好序的職位清單。",
    intro: "只需四步即可建立追蹤。擴充功能負責擷取及排序，但絕不會代替你遞交職位申請。",
    steps: [
      { target: "create", code: "01 · 篩選", shortTitle: "建立", title: "選擇哪些職位值得保留", body: "填寫追蹤名稱，使用學生資料中的職位類型或自行選擇，再按需要加入關鍵字及地點。" },
      { target: "schedule", code: "02 · 執行", shortTitle: "排程", title: "儲存，並在登入有效時執行", body: "選擇每日或每週執行。Chrome 必須保持運行，PolyU 職位平台登入狀態亦必須有效。" },
      { target: "delivery", code: "03 · 投遞", shortTitle: "電郵", title: "需要時才連接 Gmail", body: "連接 Gmail、設定最低分數，並接受獨立的電郵投遞同意。此功能完全可選。" },
      { target: "review", code: "04 · 查看", shortTitle: "清單", title: "處理儲存在本機的候選職位", body: "篩選 AI 排名清單、儲存備註、更新申請狀態，或匯出所選結果。" },
    ],
    boundariesTitle: "首次執行前請確認",
    boundaries: [
      "保持 Chrome 開啟，並確認登入後可以看到 PolyU 職位列表。",
      "AI 評分需要接受目前 AI 資料聲明；只會把候選職位詳情傳送給你所選擇的服務商。",
      "Gmail 投遞需要獨立同意，只傳送職位摘要；不會自動申請，亦不會儲存 Gmail 密碼。",
    ],
    later: "關閉",
    start: "開始建立追蹤",
  },
};

export function getJobWatchGuideCopy(language: Language): GuideCopy {
  return COPY[language];
}

interface JobWatchGuideDialogProps {
  language: Language;
  onClose: () => void;
  onNavigate: (target: JobWatchGuideTarget) => void;
}

export function JobWatchGuideDialog({
  language,
  onClose,
  onNavigate,
}: JobWatchGuideDialogProps): React.JSX.Element {
  const copy = getJobWatchGuideCopy(language);
  const dialogRef = useRef<HTMLDivElement>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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
      className="watch-guide-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="watch-guide-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="watch-guide-title"
        aria-describedby="watch-guide-intro"
      >
        <header className="watch-guide-heading">
          <div>
            <p className="watch-guide-eyebrow">{copy.eyebrow}</p>
            <h2 id="watch-guide-title">{copy.title}</h2>
            <p id="watch-guide-intro">{copy.intro}</p>
          </div>
          <button className="watch-guide-close" type="button" aria-label={copy.closeLabel} onClick={onClose}>×</button>
        </header>

        <ol className="watch-guide-steps" aria-label={copy.routeLabel}>
          {copy.steps.map((step, index) => (
            <li key={step.target}>
              <button type="button" onClick={() => onNavigate(step.target)}>
                <span className="watch-guide-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span>
                  <small>{step.code}</small>
                  <strong>{step.title}</strong>
                  <span>{step.body}</span>
                </span>
                <b aria-hidden="true">→</b>
              </button>
            </li>
          ))}
        </ol>

        <aside className="watch-guide-boundaries">
          <strong>{copy.boundariesTitle}</strong>
          <ul>{copy.boundaries.map((item) => <li key={item}>{item}</li>)}</ul>
        </aside>

        <footer className="watch-guide-actions">
          <button className="button secondary-button" type="button" onClick={onClose}>{copy.later}</button>
          <button ref={startButtonRef} className="button" type="button" onClick={() => onNavigate("create")}>{copy.start} <span aria-hidden="true">→</span></button>
        </footer>
      </div>
    </div>
  );
}
