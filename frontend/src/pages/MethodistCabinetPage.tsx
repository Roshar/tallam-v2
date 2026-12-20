import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { CabinetLayout } from "../components/Layout";
import { TablePagination } from "../components/TablePagination";
import { api } from "../api/client";
import type {
  MethodistCardsResponse,
  MethodistSchoolsResponse,
  WorkersPageLimit,
} from "../types/school";

function currentAcademicStartYear(): number {
  const now = new Date();
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

function formatCardDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "short" }).format(date);
}

function cardTypeLabel(type: "full" | "method"): string {
  return type === "method" ? "Методическая" : "Комплексная";
}

function coverageText(evaluated: number, total: number): string {
  if (!total) return "—";
  return `${evaluated} из ${total}`;
}

export function MethodistCabinetPage() {
  const { user, loading, logout } = useAuth();
  const [view, setView] = useState<"schools" | "cards">("schools");
  const [academicYear, setAcademicYear] = useState(currentAcademicStartYear());
  const [academicYears, setAcademicYears] = useState<number[]>([
    currentAcademicStartYear(),
  ]);
  const [schoolsData, setSchoolsData] = useState<MethodistSchoolsResponse | null>(
    null,
  );
  const [cardsData, setCardsData] = useState<MethodistCardsResponse | null>(null);
  const [schoolFilter, setSchoolFilter] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<WorkersPageLimit>(20);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (user?.accountType !== "methodist") return;
    let active = true;
    setLoadingData(true);
    setError("");
    const load =
      view === "schools"
        ? api
            .methodistSchools({ page, limit, search, academicYear })
            .then((result) => {
              if (!active) return;
              setSchoolsData(result);
              setAcademicYears((previous) =>
                Array.from(new Set([...result.academicYears, ...previous]))
                  .sort((a, b) => b - a),
              );
            })
        : api
            .methodistCards({
              page,
              limit,
              academicYear,
              schoolId: schoolFilter?.id,
            })
            .then((result) => {
              if (!active) return;
              setCardsData(result);
              setAcademicYears((previous) =>
                Array.from(new Set([...result.academicYears, ...previous]))
                  .sort((a, b) => b - a),
              );
            });
    load
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [view, page, limit, search, academicYear, schoolFilter?.id, user?.accountType]);

  if (loading) {
    return <div className="loading-state">Загрузка...</div>;
  }

  if (user?.accountType === "accountant") {
    return <Navigate to="/status" replace />;
  }

  if (!user || user.accountType !== "methodist") {
    return <Navigate to="/auth" replace />;
  }

  const fullName = [user.surname, user.firstname, user.patronymic]
    .filter(Boolean)
    .join(" ");
  const yearOptions = Array.from(new Set([academicYear, ...academicYears])).sort(
    (a, b) => b - a,
  );
  const activeData = view === "schools" ? schoolsData : cardsData;
  const subjects = activeData?.subjects ?? [];
  const area = activeData?.area ?? "";

  function switchView(next: "schools" | "cards") {
    setView(next);
    setPage(1);
    if (next === "cards") setSchoolFilter(null);
  }

  function openSchoolCards(school: { id: number; schoolName: string }) {
    setSchoolFilter({ id: school.id, name: school.schoolName });
    setCardsData(null);
    setView("cards");
    setPage(1);
  }

  function changeYear(value: string) {
    setAcademicYear(Number(value));
    setPage(1);
  }

  return (
    <CabinetLayout
      roleLabel="Методист"
      userEmail={user.email}
      onLogout={() => void logout()}
      menu={[
        {
          id: "schools",
          label: "Школы",
          active: view === "schools",
          onClick: () => switchView("schools"),
        },
        {
          id: "cards",
          label: "Карты оценивания",
          active: view === "cards",
          onClick: () => switchView("cards"),
        },
      ]}
    >
      <div className="methodist-page">
        <header className="methodist-page__header">
          <p className="methodist-page__eyebrow">Кабинет методиста</p>
          <h2 className="page-title">
            {view === "schools" ? "Школы" : "Карты оценивания"}
          </h2>
          <p className="page-subtitle">
            {fullName || user.email}
            {area ? ` · ${area}` : ""}
          </p>
        </header>

        {error ? <div className="alert alert-error">{error}</div> : null}

        <div className="methodist-chips">
          <span className="methodist-chips__label">Ваши предметы:</span>
          {subjects.length ? (
            subjects.map((subject) => (
              <span className="methodist-chips__item" key={subject}>
                {subject}
              </span>
            ))
          ) : (
            <span className="methodist-chips__empty">не назначены</span>
          )}
        </div>

        {view === "schools" && schoolsData && !subjects.length ? (
          <div className="alert alert-error">
            У учётной записи не назначены предметы. Показатели по школам будут
            нулевыми - обратитесь к администрации.
          </div>
        ) : null}

        <div className="methodist-toolbar">
          <label className="methodist-year">
            <span>Учебный год</span>
            <select
              className="form-input"
              value={academicYear}
              onChange={(event) => changeYear(event.target.value)}
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}/{year + 1}
                </option>
              ))}
            </select>
          </label>
          {view === "schools" ? (
            <label className="methodist-search">
              <span>Поиск по школам</span>
              <input
                className="form-input"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Название школы"
              />
            </label>
          ) : null}
        </div>

        {view === "schools" ? (
          <>
            {schoolsData ? (
              <div className="methodist-summary">
                <div className="methodist-summary__card">
                  <span>Школ в районе</span>
                  <strong>{schoolsData.summary.schools}</strong>
                </div>
                <div className="methodist-summary__card">
                  <span>Педагогов по предметам</span>
                  <strong>{schoolsData.summary.teachers}</strong>
                </div>
                <div className="methodist-summary__card">
                  <span>Охват педагогов</span>
                  <strong>
                    {schoolsData.summary.coveragePercent == null
                      ? "—"
                      : `${schoolsData.summary.coveragePercent}%`}
                  </strong>
                  <small>
                    {coverageText(
                      schoolsData.summary.evaluatedTeachers,
                      schoolsData.summary.teachers,
                    )}
                  </small>
                </div>
                <div className="methodist-summary__card">
                  <span>Карт за учебный год</span>
                  <strong>{schoolsData.summary.cards}</strong>
                </div>
              </div>
            ) : null}

            {schoolsData ? (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Школа</th>
                        <th>Педагогов по предметам</th>
                        <th>Охват педагогов</th>
                        <th>Карт за учебный год</th>
                        <th>Последняя оценка</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schoolsData.items.map((school) => {
                        const noCards = school.cardsCount === 0;
                        return (
                          <tr
                            key={school.id}
                            className={
                              noCards
                                ? "methodist-school-row methodist-school-row--empty"
                                : "methodist-school-row"
                            }
                          >
                            <td>
                              <strong>{school.schoolName}</strong>
                              {noCards ? (
                                <span className="methodist-nocard-badge">
                                  Нет оценок за год
                                </span>
                              ) : null}
                            </td>
                            <td>{school.teachersCount}</td>
                            <td>
                              {school.teachersCount
                                ? `${coverageText(
                                    school.evaluatedTeachers,
                                    school.teachersCount,
                                  )} (${school.coveragePercent ?? 0}%)`
                                : "—"}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="methodist-card-link"
                                onClick={() => openSchoolCards(school)}
                              >
                                {school.cardsCount}
                              </button>
                            </td>
                            <td>{formatCardDate(school.lastCardAt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {loadingData ? (
                  <p className="page-subtitle">Загрузка списка...</p>
                ) : schoolsData.items.length === 0 ? (
                  <p className="page-subtitle">
                    В вашем районе школы по этому запросу не найдены.
                  </p>
                ) : null}
                <TablePagination
                  page={page}
                  limit={limit}
                  total={schoolsData.pagination.total}
                  disabled={loadingData}
                  onPageChange={setPage}
                  onLimitChange={(value) => {
                    setLimit(value);
                    setPage(1);
                  }}
                />
              </>
            ) : loadingData ? (
              <p className="page-subtitle">Загрузка...</p>
            ) : null}
          </>
        ) : (
          <>
            {schoolFilter ? (
              <div className="methodist-cards-filter">
                <span>
                  Школа: <strong>{schoolFilter.name}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setSchoolFilter(null);
                    setPage(1);
                  }}
                >
                  Показать все школы
                </button>
              </div>
            ) : null}

            {cardsData ? (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Дата</th>
                        <th>Школа</th>
                        <th>Педагог</th>
                        <th>Предмет</th>
                        <th>Тема</th>
                        <th>Класс</th>
                        <th>Карта</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cardsData.items.map((card) => (
                        <tr key={card.id}>
                          <td>{formatCardDate(card.date)}</td>
                          <td>{card.schoolName}</td>
                          <td>{card.teacherName}</td>
                          <td>{card.discipline}</td>
                          <td>{card.theme || "—"}</td>
                          <td>{card.classLabel || "—"}</td>
                          <td>
                            <span
                              className={`methodist-card-type methodist-card-type--${card.cardType}`}
                            >
                              {cardTypeLabel(card.cardType)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {loadingData ? (
                  <p className="page-subtitle">Загрузка карт...</p>
                ) : cardsData.items.length === 0 ? (
                  <p className="page-subtitle">
                    Карт за выбранный учебный год не найдено.
                  </p>
                ) : null}
                <TablePagination
                  page={page}
                  limit={limit}
                  total={cardsData.pagination.total}
                  disabled={loadingData}
                  onPageChange={setPage}
                  onLimitChange={(value) => {
                    setLimit(value);
                    setPage(1);
                  }}
                />
              </>
            ) : loadingData ? (
              <p className="page-subtitle">Загрузка...</p>
            ) : null}
          </>
        )}
      </div>
    </CabinetLayout>
  );
}
