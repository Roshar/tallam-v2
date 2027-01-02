import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { LessonAnalysisTabs } from "../../components/LessonAnalysisTabs";
import { TablePagination } from "../../components/TablePagination";
import "../../styles/methodist.css";
import type {
  SchoolMethodistEvaluationItem,
  SchoolMethodistEvaluationsResponse,
  WorkersPageLimit,
} from "../../types/school";

function currentAcademicStartYear(): number {
  const now = new Date();
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("ru-RU");
}

function cardTypeLabel(type: SchoolMethodistEvaluationItem["cardType"]): string {
  return type === "full" ? "Комплексная" : "Методическая";
}

export function MethodistEvaluationsPage() {
  const [items, setItems] = useState<SchoolMethodistEvaluationItem[]>([]);
  const [academicYear, setAcademicYear] = useState(currentAcademicStartYear());
  const [academicYears, setAcademicYears] = useState<number[]>([currentAcademicStartYear()]);
  const [cardType, setCardType] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<WorkersPageLimit>(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<SchoolMethodistEvaluationsResponse | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .schoolMethodistEvaluations({ page, limit, academicYear, search, cardType })
      .then((result) => {
        if (!active) return;
        setData(result);
        setItems(result.items);
        setTotal(result.pagination.total);
        setAcademicYears(
          Array.from(new Set([...result.academicYears, ...academicYears, academicYear])).sort(
            (a, b) => b - a,
          ),
        );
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, academicYear, search, cardType]);

  const currentYear = currentAcademicStartYear();
  const hasFilters = Boolean(searchInput.trim() || cardType) || academicYear !== currentYear;

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setCardType("");
    setAcademicYear(currentYear);
    setPage(1);
  }

  return (
    <div className="card">
      <div className="card-body">
        <LessonAnalysisTabs active="methodist" />
        <header className="school-guide__header">
          <h2 className="page-title">Оценки методиста</h2>
          <p className="page-subtitle">
            Оценки, которые методисты поставили учителям вашей школы. Школьные
            оценки и аналитика остаются в прежних разделах и не меняются.
          </p>
        </header>

        <div className="mp-filters">
          <label className="mp-field mp-field--search">
            <span>Поиск</span>
            <input
              className="form-input"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="ФИО педагога или тема урока"
            />
          </label>
          <label className="mp-field mp-field--year">
            <span>Учебный год</span>
            <select
              className="form-input"
              value={academicYear}
              onChange={(event) => {
                setAcademicYear(Number(event.target.value));
                setPage(1);
              }}
            >
              {Array.from(new Set([academicYear, ...academicYears])).sort((a, b) => b - a).map((year) => (
                <option key={year} value={year}>
                  {year}/{year + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="mp-field">
            <span>Тип карты</span>
            <select
              className="form-input"
              value={cardType}
              onChange={(event) => {
                setCardType(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Все типы</option>
              <option value="method">Методическая</option>
              <option value="full">Комплексная</option>
            </select>
          </label>
          {hasFilters ? (
            <button type="button" className="btn btn-ghost mp-reset" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          ) : null}
        </div>

        {error ? <div className="alert alert-error">{error}</div> : null}

        {loading && !data ? (
          <p className="page-subtitle">Загрузка...</p>
        ) : (
          <>
            {loading ? <p className="page-subtitle">Обновляем список...</p> : null}
            <div className="mp-table-wrap">
              <table className="mp-table mp-table--cards">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Педагог</th>
                    <th>Предмет</th>
                    <th>Тема урока</th>
                    <th>Класс</th>
                    <th>Тип</th>
                    <th>Итог</th>
                    <th>Методист</th>
                    <th>
                      <span className="mp-visually-hidden">Действие</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td data-label="Дата">{formatDate(item.date)}</td>
                      <td data-label="Педагог">{item.teacherName}</td>
                      <td data-label="Предмет">{item.subject}</td>
                      <td data-label="Тема урока">{item.theme || "Без темы"}</td>
                      <td data-label="Класс">{item.classLabel || "—"}</td>
                      <td data-label="Тип">
                        <span className={`mp-type mp-type--${item.cardType}`}>
                          {cardTypeLabel(item.cardType)}
                        </span>
                      </td>
                      <td data-label="Итог">
                        <div className="mp-score">
                          <strong>{item.score.percent}%</strong>
                          <span>
                            {item.score.sum} из {item.score.max} баллов
                          </span>
                        </div>
                      </td>
                      <td data-label="Методист">{item.methodistName}</td>
                      <td data-label="Действие">
                        <Link
                          className="mp-open"
                          to={`/school/lesson-analysis/methodist-evaluations/${item.id}`}
                          aria-label={`Открыть оценку методиста: ${item.teacherName}, ${item.theme || "без темы"}`}
                        >
                          Открыть
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!loading && items.length === 0 ? (
              <p className="mp-empty">
                Пока нет оценок методиста по выбранным условиям.
              </p>
            ) : null}
            <TablePagination
              page={page}
              limit={limit}
              total={total}
              disabled={loading}
              onPageChange={setPage}
              onLimitChange={(next) => {
                setLimit(next);
                setPage(1);
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
