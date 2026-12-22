import { Fragment, useMemo } from "react";
import {
  FULL_GROUPS,
  METHOD_GROUPS,
  type CriteriaGroup,
} from "../data/evaluationCriteria";
import type { EvaluationDetail } from "../types/school";

export function EvaluationReadOnlyView({
  detail,
  title = "Оценка методиста",
}: {
  detail: EvaluationDetail;
  title?: string;
}) {
  const groups: CriteriaGroup[] = useMemo(
    () => (detail.cardType === "full" ? FULL_GROUPS : METHOD_GROUPS),
    [detail.cardType],
  );
  const total = Object.values(detail.scores).reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  );
  const max = detail.cardType === "full" ? 58 : 33;
  const percent = max ? Math.round((total * 100) / max) : 0;

  return (
    <>
      <section className="evaluate-meta">
        <h2 className="evaluate-meta__title">{title}</h2>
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
              <th className="evaluate-table__label">Критерии оценки урока</th>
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
                        <span className="evaluation-view__level">{block.level}</span>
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
  );
}
