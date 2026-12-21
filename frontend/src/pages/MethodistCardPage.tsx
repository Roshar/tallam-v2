import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import "../styles/methodist.css";
import { useAuth } from "../context/AuthContext";
import { CabinetLayout } from "../components/Layout";
import {
  FULL_GROUPS,
  METHOD_GROUPS,
  type CriteriaGroup,
} from "../data/evaluationCriteria";
import type { EvaluationDetail } from "../types/school";

export function MethodistCardPage({
  kind = "school",
}: {
  kind?: "school" | "own";
} = {}) {
  const { user, loading, logout } = useAuth();
  const { cardId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<EvaluationDetail | null>(null);
  const [loadingCard, setLoadingCard] = useState(true);
  const [error, setError] = useState("");
  const numericCardId = Number(cardId);

  useEffect(() => {
    if (user?.accountType !== "methodist") return;
    if (!Number.isInteger(numericCardId) || numericCardId <= 0) {
      setError("Некорректный номер карты");
      setLoadingCard(false);
      return;
    }
    let active = true;
    setLoadingCard(true);
    setError("");
    (kind === "own"
      ? api.methodistOwnCardDetail(numericCardId)
      : api.methodistCardDetail(numericCardId)
    )
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingCard(false);
      });
    return () => {
      active = false;
    };
  }, [kind, numericCardId, user?.accountType]);

  const groups: CriteriaGroup[] = useMemo(
    () => (detail?.cardType === "full" ? FULL_GROUPS : METHOD_GROUPS),
    [detail?.cardType],
  );

  if (loading) {
    return <div className="loading-state">Загрузка...</div>;
  }
  if (!user || user.accountType !== "methodist") {
    return <Navigate to="/auth" replace />;
  }

  const fullName = [user.surname, user.firstname, user.patronymic]
    .filter(Boolean)
    .join(" ");
  const queryString = searchParams.toString();
  const backHref = `/methodist/cabinet${queryString ? `?${queryString}` : ""}`;

  function goCabinet(view: "schools" | "cards" | "my") {
    const next = new URLSearchParams(searchParams);
    if (view === "schools") next.delete("view");
    else next.set("view", view);
    navigate(`/methodist/cabinet${next.toString() ? `?${next.toString()}` : ""}`);
  }

  const total = detail
    ? Object.values(detail.scores).reduce((sum, value) => sum + Number(value || 0), 0)
    : 0;
  const max = detail ? (detail.cardType === "full" ? 58 : 33) : 0;
  const percent = max ? Math.round((total * 100) / max) : 0;

  return (
    <CabinetLayout
      roleLabel="Методист"
      userName={fullName || user.email}
      userEmail={user.email}
      onLogout={() => void logout()}
      menu={[
        {
          id: "schools",
          label: "Школы",
          onClick: () => goCabinet("schools"),
        },
        {
          id: "cards",
          label: "Карты оценивания",
          active: kind === "school",
          onClick: () => goCabinet("cards"),
        },
        {
          id: "my",
          label: "Мои оценки",
          active: kind === "own",
          onClick: () => goCabinet("my"),
        },
      ]}
    >
      <div className="evaluate-page evaluation-view mp-card-view">
        <div className="mp-card-nav print-hide">
          <Link to={backHref} className="teacher-profile__back">
            {kind === "own" ? "← К моим оценкам" : "← К картам оценивания"}
          </Link>
        </div>

        {error ? (
          <div className="alert alert-error">
            {error}
            <div className="mp-card-nav__back-error">
              <Link to={backHref} className="teacher-profile__back">
                Вернуться к картам
              </Link>
            </div>
          </div>
        ) : null}

        {loadingCard ? <p className="mp-loading">Загрузка карты...</p> : null}

        {detail ? (
          <>
            <section className="evaluate-meta">
              <h2 className="evaluate-meta__title">
                {kind === "own" ? "Оценка методиста" : "Карта оценивания"}
              </h2>
              <h3 className="evaluate-meta__fio">
                ФИО: <span>{detail.teacher.fullName}</span>
              </h3>
              <table className="evaluation-view__meta">
                <tbody>
                  <tr>
                    <th>Дата</th>
                    <td>{detail.dateLabel}</td>
                  </tr>
                  <tr>
                    <th>Школа</th>
                    <td>{detail.schoolName}</td>
                  </tr>
                  <tr>
                    <th>Оценивающий</th>
                    <td>{detail.evaluatorLabel}</td>
                  </tr>
                  <tr>
                    <th>Предмет</th>
                    <td>{detail.disciplineTitle}</td>
                  </tr>
                  <tr>
                    <th>Класс</th>
                    <td>{detail.classLabel}</td>
                  </tr>
                  <tr>
                    <th>Тема</th>
                    <td>{detail.thema}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section className="mp-card-result" aria-label="Итоговый результат карты">
              <div className="mp-card-result__total">
                <span>Итоговый результат</span>
                <strong>{percent}%</strong>
                <small>
                  {total} из {max} баллов
                </small>
              </div>
              {detail.blocks.map((block) => (
                <div key={block.id} className="mp-card-result__block">
                  <span>{block.title}</span>
                  <strong>{block.percent}%</strong>
                  <small>{block.level}</small>
                </div>
              ))}
            </section>

            <div className="evaluate-table-wrap">
              <table className="evaluate-table">
                <colgroup>
                  <col />
                  <col className="evaluate-table__col-score" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="evaluate-table__label">
                      Критерии оценки урока
                    </th>
                    <th className="evaluate-table__score">Баллы</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => {
                    const block = detail.blocks.find((item) => item.id === group.id);
                    return (
                      <Fragment key={group.id}>
                        <tr className="evaluate-table__group">
                          <td className="evaluate-table__label">{group.title}</td>
                          <td className="evaluate-table__score">
                            {group.maxScoreLabel}
                          </td>
                        </tr>
                        {group.subsections.map((section) => (
                          <Fragment key={`${group.id}-${section.id}`}>
                            {section.title ? (
                              <tr className="evaluate-table__subsection">
                                <td className="evaluate-table__label" colSpan={2}>
                                  {section.title}
                                </td>
                              </tr>
                            ) : null}
                            {section.items.map((item) => (
                              <tr key={item.key} className="evaluate-table__item">
                                <td className="evaluate-table__label">
                                  {item.code}. {item.title}
                                </td>
                                <td className="evaluate-table__score">
                                  {detail.displayedScores[item.key] ?? "—"}
                                </td>
                              </tr>
                            ))}
                          </Fragment>
                        ))}
                        {block ? (
                          <tr
                            className={`evaluation-view__result evaluation-view__result--${block.levelStyle}`}
                          >
                            <td>
                              Результат:
                              <small>
                                100-75% - выше базового, 74-50% - базовый, 49-0% - ниже базового
                              </small>
                            </td>
                            <td className="evaluate-table__score">
                              <strong>{block.percent}%</strong>
                              <span className="evaluation-view__level">
                                {block.level}
                              </span>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </CabinetLayout>
  );
}
