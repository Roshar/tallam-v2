import { Link } from "react-router-dom";

interface LessonAnalysisTabsProps {
  active: "participants" | "methodist";
}

export function LessonAnalysisTabs({ active }: LessonAnalysisTabsProps) {
  return (
    <nav className="analytics-page-tabs" aria-label="Раздел «Анализ урока»">
      <Link
        to="/school/lesson-analysis"
        className={`analytics-page-tabs__item${active === "participants" ? " active" : ""}`}
        aria-current={active === "participants" ? "page" : undefined}
      >
        Участники проекта
      </Link>
      <Link
        to="/school/lesson-analysis/methodist-evaluations"
        className={`analytics-page-tabs__item${active === "methodist" ? " active" : ""}`}
        aria-current={active === "methodist" ? "page" : undefined}
      >
        Оценки методиста
      </Link>
    </nav>
  );
}
