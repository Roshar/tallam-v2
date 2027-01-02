import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { EvaluationReadOnlyView } from "../../components/EvaluationReadOnlyView";
import "../../styles/methodist.css";
import type { EvaluationDetail } from "../../types/school";

export function MethodistEvaluationViewPage() {
  const { cardId = "" } = useParams();
  const [detail, setDetail] = useState<EvaluationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const numericCardId = Number(cardId);

  useEffect(() => {
    if (!Number.isInteger(numericCardId) || numericCardId <= 0) {
      setError("Некорректный номер оценки");
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    api
      .schoolMethodistEvaluationDetail(numericCardId)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [numericCardId]);

  return (
    <div className="evaluate-page evaluation-view mp-card-view">
      <div className="mp-card-nav print-hide">
        <Link
          to="/school/lesson-analysis/methodist-evaluations"
          className="teacher-profile__back"
        >
          ← К оценкам методиста
        </Link>
      </div>
      {error ? (
        <div className="alert alert-error">
          {error}
          <div className="mp-card-nav__back-error">
            <Link
              to="/school/lesson-analysis/methodist-evaluations"
              className="teacher-profile__back"
            >
              Вернуться к оценкам методиста
            </Link>
          </div>
        </div>
      ) : null}
      {loading ? <p className="mp-loading">Загрузка оценки...</p> : null}
      {detail ? <EvaluationReadOnlyView detail={detail} /> : null}
    </div>
  );
}
