import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { CabinetLayout } from "../components/Layout";
import { TablePagination } from "../components/TablePagination";
import { api } from "../api/client";
import "../styles/methodist.css";
import type {
  MethodistCardGroupsResponse,
  MethodistSchoolFilter,
  MethodistSchoolSort,
  MethodistSchoolsResponse,
  WorkersPageLimit,
} from "../types/school";

function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase("ru")
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function schoolMatchesSearch(schoolName: string, query: string): boolean {
  const haystack = normalizeSearch(schoolName);
  const tokens = normalizeSearch(query).split(" ").filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => haystack.includes(token));
}

function currentAcademicStartYear(): number {
  const now = new Date();
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

function parsePositiveInt(value: string | null, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseLimit(value: string | null): WorkersPageLimit {
  return value === "50" ? 50 : value === "100" ? 100 : 20;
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

function coverageLabel(evaluated: number, total: number): string {
  if (!total) return "—";
  return `${evaluated} из ${total}`;
}

function normalizeFilter(value: string | null): MethodistSchoolFilter {
  return value === "withoutCards" ||
    value === "withoutTeachers" ||
    value === "fullCoverage"
    ? value
    : "all";
}

function normalizeSort(value: string | null): MethodistSchoolSort {
  return value === "teachers" ||
    value === "coverage" ||
    value === "cards" ||
    value === "last"
    ? value
    : "name";
}

const QUICK_FILTERS: Array<{
  value: MethodistSchoolFilter;
  label: string;
  countKey: "all" | "withoutCards" | "withoutTeachers" | "fullCoverage";
}> = [
  { value: "all", label: "Все школы", countKey: "all" },
  { value: "withoutCards", label: "Без оценок за год", countKey: "withoutCards" },
  { value: "withoutTeachers", label: "Без педагогов по предмету", countKey: "withoutTeachers" },
  { value: "fullCoverage", label: "Полный охват", countKey: "fullCoverage" },
];

export function MethodistCabinetPage() {
  const { user, loading, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [schoolsData, setSchoolsData] = useState<MethodistSchoolsResponse | null>(null);
  const [cardsData, setCardsData] = useState<MethodistCardGroupsResponse | null>(null);
  const [myCardsData, setMyCardsData] = useState<MethodistCardGroupsResponse | null>(null);
  const [expandedTeachers, setExpandedTeachers] = useState<Set<string>>(new Set());
  const [academicYears, setAcademicYears] = useState<number[]>([
    currentAcademicStartYear(),
  ]);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const schoolSearchRef = useRef<HTMLInputElement>(null);

  const viewRaw = searchParams.get("view");
  const view = viewRaw === "cards" || viewRaw === "my" ? viewRaw : "schools";
  const yearParam = Number(searchParams.get("year"));
  const academicYear =
    Number.isInteger(yearParam) && yearParam >= 2000
      ? yearParam
      : currentAcademicStartYear();
  const limit = parseLimit(searchParams.get("limit"));
  const schoolSearch = searchParams.get("schoolSearch") ?? "";
  const schoolFilter = normalizeFilter(searchParams.get("schoolFilter"));
  const schoolSort = normalizeSort(searchParams.get("schoolSort"));
  const schoolOrder = searchParams.get("schoolOrder") === "desc" ? "desc" : "asc";
  const schoolPage = parsePositiveInt(searchParams.get("schoolPage"), 1);
  const cardsPage = parsePositiveInt(searchParams.get("cardsPage"), 1);
  const cardSearch = searchParams.get("cardSearch") ?? "";
  const scopedSchoolId =
    parsePositiveInt(searchParams.get("schoolId"), 0) || undefined;
  const scopedSubjectId =
    parsePositiveInt(searchParams.get("subjectId"), 0) || undefined;
  const cardTypeRaw = searchParams.get("cardType");
  const cardType = cardTypeRaw === "full" || cardTypeRaw === "method" ? cardTypeRaw : undefined;

  function updateParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next, { replace: true });
  }

  useEffect(() => {
    if (user?.accountType !== "methodist") return;
    let active = true;
    setLoadingData(true);
    setError("");
    const request =
      view === "schools"
        ? api
            .methodistSchools({
              page: schoolPage,
              limit,
              search: schoolSearch,
              academicYear,
              filter: schoolFilter,
              sort: schoolSort,
              order: schoolOrder,
            })
            .then((result) => {
              if (!active) return;
              setSchoolsData(result);
              setAcademicYears((previous) =>
                Array.from(new Set([...result.academicYears, ...previous, academicYear]))
                  .sort((a, b) => b - a),
              );
            })
        : view === "cards"
          ? api
              .methodistCardGroups({
                page: cardsPage,
                limit,
                academicYear,
                schoolId: scopedSchoolId,
                subjectId: scopedSubjectId,
                cardType,
                search: cardSearch,
              })
              .then((result) => {
                if (!active) return;
                setCardsData(result);
                setAcademicYears((previous) =>
                  Array.from(new Set([...result.academicYears, ...previous, academicYear]))
                    .sort((a, b) => b - a),
                );
              })
          : api
              .methodistOwnCardGroups({
                page: cardsPage,
                limit,
                academicYear,
                schoolId: scopedSchoolId,
                subjectId: scopedSubjectId,
                cardType,
                search: cardSearch,
              })
              .then((result) => {
                if (!active) return;
                setMyCardsData(result);
                setAcademicYears((previous) =>
                  Array.from(new Set([...result.academicYears, ...previous, academicYear]))
                    .sort((a, b) => b - a),
                );
              });
    request
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [
    view,
    schoolPage,
    cardsPage,
    limit,
    schoolSearch,
    schoolFilter,
    schoolSort,
    schoolOrder,
    cardSearch,
    scopedSchoolId,
    scopedSubjectId,
    cardType,
    academicYear,
    user?.accountType,
  ]);

  useEffect(() => {
    setExpandedTeachers(new Set());
  }, [view, cardsPage, limit, academicYear, cardSearch, scopedSchoolId, scopedSubjectId, cardType]);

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
  const activeData =
    view === "schools" ? schoolsData : view === "cards" ? cardsData : myCardsData;
  const cardsListData: MethodistCardGroupsResponse | null =
    view === "schools" ? null : (activeData as MethodistCardGroupsResponse | null);
  const contextData = activeData ?? schoolsData ?? cardsData ?? myCardsData;
  const subjects = contextData?.subjects ?? [];
  const area = contextData?.area ?? "";
  const yearOptions = Array.from(new Set([academicYear, ...academicYears])).sort(
    (a, b) => b - a,
  );
  const suggestionQuery = normalizeSearch(schoolSearch);
  const schoolSuggestions = suggestionQuery
    ? (schoolsData?.schoolOptions ?? [])
        .filter((school) => schoolMatchesSearch(school.name, suggestionQuery))
        .sort((a, b) => {
          const an = normalizeSearch(a.name);
          const bn = normalizeSearch(b.name);
          const aStart = an.startsWith(suggestionQuery) ? 0 : 1;
          const bStart = bn.startsWith(suggestionQuery) ? 0 : 1;
          return aStart - bStart || an.localeCompare(bn, "ru");
        })
        .slice(0, 8)
    : [];
  const showSuggestions =
    searchFocused && suggestionQuery.length > 0;
  const activeSuggestion = showSuggestions
    ? schoolSuggestions[suggestionIndex]
    : undefined;

  function chooseSchool(schoolName: string) {
    setSuggestionIndex(0);
    setSearchFocused(false);
    updateParams({
      schoolSearch: schoolName,
      schoolFilter: null,
      schoolPage: null,
    });
    schoolSearchRef.current?.blur();
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!showSuggestions) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSuggestionIndex((index) =>
        schoolSuggestions.length ? (index + 1) % schoolSuggestions.length : 0,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSuggestionIndex((index) =>
        schoolSuggestions.length
          ? (index - 1 + schoolSuggestions.length) % schoolSuggestions.length
          : 0,
      );
    } else if (event.key === "Enter" && activeSuggestion) {
      event.preventDefault();
      chooseSchool(activeSuggestion.name);
    } else if (event.key === "Escape") {
      setSearchFocused(false);
    }
  }

  function switchView(next: "schools" | "cards" | "my") {
    updateParams({ view: next === "schools" ? null : next });
  }

  function toggleTeacherGroup(groupKey: string) {
    setExpandedTeachers((previous) => {
      const next = new Set(previous);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }

  function openSchoolCards(school: { id: number; schoolName: string }) {
    updateParams({
      view: "cards",
      schoolId: String(school.id),
      cardsPage: null,
    });
  }

  function changeYear(value: string) {
    updateParams({ year: value, schoolPage: null, cardsPage: null });
  }

  function changeSort(field: MethodistSchoolSort) {
    const nextOrder =
      schoolSort === field && schoolOrder === "asc" ? "desc" : "asc";
    updateParams({
      schoolSort: field === "name" && nextOrder === "asc" ? null : field,
      schoolOrder: field === "name" && nextOrder === "asc" ? null : nextOrder,
      schoolPage: null,
    });
  }

  function resetCardFilters() {
    updateParams({
      cardSearch: null,
      schoolId: null,
      subjectId: null,
      cardType: null,
      cardsPage: null,
    });
  }

  const showSubjectColumn =
    (cardsListData?.subjectOptions.length ?? 0) > 1;

  function sortButton(field: MethodistSchoolSort, label: string, help?: string) {
    const active = schoolSort === field;
    return (
      <button
        type="button"
        className="mp-sort"
        onClick={() => changeSort(field)}
        title={help}
      >
        {label}
        <span className="mp-sort__arrow" aria-hidden="true">
          {active ? (schoolOrder === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </button>
    );
  }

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
          active: view === "schools",
          onClick: () => switchView("schools"),
        },
        {
          id: "cards",
          label: "Карты оценивания",
          active: view === "cards",
          onClick: () => switchView("cards"),
        },
        {
          id: "my",
          label: "Мои оценки",
          active: view === "my",
          onClick: () => switchView("my"),
        },
      ]}
    >
      <div className={loadingData ? "mp-page mp-page--loading" : "mp-page"}>
        <header className="mp-head">
          <h1 className="mp-title">
            {view === "schools"
              ? "Школы"
              : view === "cards"
                ? "Карты оценивания"
                : "Мои оценки"}
          </h1>
          <p className="mp-context">
            {area ? <span>{area}</span> : null}
            {area && (subjects.length || contextData) ? (
              <span className="mp-context__dot" aria-hidden="true">
                ·
              </span>
            ) : null}
            <span>
              {subjects.length
                ? subjects.join(", ")
                : contextData
                  ? "предметы не назначены"
                  : ""}
            </span>
          </p>
        </header>

        {view === "my" ? (
          <div className="mp-my-bar">
            <p>
              Здесь только ваши оценки. Оценки школ и внешних экспертов - во
              вкладке «Карты оценивания».
            </p>
            <Link className="btn btn-primary" to="/methodist/evaluate">
              Оценить урок
            </Link>
          </div>
        ) : null}

        {error ? <div className="alert alert-error">{error}</div> : null}

        {view === "schools" && schoolsData ? (
          <section className="mp-stats" aria-label="Сводка по району">
            <div className="mp-stat">
              <span className="mp-stat__label">Школ в районе</span>
              <strong className="mp-stat__value">{schoolsData.summary.schools}</strong>
            </div>
            <div className="mp-stat">
              <span className="mp-stat__label">Педагогов по предметам</span>
              <strong className="mp-stat__value">{schoolsData.summary.teachers}</strong>
            </div>
            <button
              type="button"
              className="mp-stat mp-stat--button"
              onClick={() =>
                updateParams({
                  view: null,
                  schoolFilter: null,
                  schoolSort: "coverage",
                  schoolOrder: "asc",
                  schoolPage: null,
                })
              }
              title="Показать школы с самым низким охватом"
            >
              <span className="mp-stat__label">Охват педагогов</span>
              <span className="mp-coverage-stat">
                <strong className="mp-stat__value">
                  {schoolsData.summary.coveragePercent == null
                    ? "—"
                    : `${schoolsData.summary.coveragePercent}%`}
                </strong>
                <span className="mp-stat__sub">
                  {coverageLabel(
                    schoolsData.summary.evaluatedTeachers,
                    schoolsData.summary.teachers,
                  )}
                </span>
              </span>
              <span
                className="mp-progress"
                role="progressbar"
                aria-label="Охват педагогов"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={schoolsData.summary.coveragePercent ?? 0}
              >
                <span
                  className="mp-progress__bar"
                  style={{
                    width: `${schoolsData.summary.coveragePercent ?? 0}%`,
                  }}
                />
              </span>
              <span className="mp-stat__hint">Смотреть по возрастанию охвата →</span>
            </button>
            <button
              type="button"
              className="mp-stat mp-stat--button"
              onClick={() => updateParams({ view: "cards" })}
              title="Открыть карты оценивания"
            >
              <span className="mp-stat__label">Карт за учебный год</span>
              <strong className="mp-stat__value">{schoolsData.summary.cards}</strong>
              <span className="mp-stat__hint">Открыть карты →</span>
            </button>
          </section>
        ) : null}

        {view === "schools" ? (
          <>
            <div className="mp-toolbar">
              <label className="mp-field mp-field--year">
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
              <div className="mp-field mp-field--search">
                <label htmlFor="methodist-school-search">Поиск по школам</label>
                <div className="mp-suggest">
                  <input
                    id="methodist-school-search"
                    ref={schoolSearchRef}
                    className="form-input"
                    type="search"
                    value={schoolSearch}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={showSuggestions}
                    aria-controls="methodist-school-suggestions"
                    aria-activedescendant={
                      activeSuggestion
                        ? `methodist-school-suggestion-${activeSuggestion.id}`
                        : undefined
                    }
                    onChange={(event) => {
                      setSuggestionIndex(0);
                      updateParams({
                        schoolSearch: event.target.value || null,
                        schoolPage: null,
                      });
                    }}
                    onFocus={() => {
                      setSearchFocused(true);
                      setSuggestionIndex(0);
                    }}
                    onBlur={() => setSearchFocused(false)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Например: МБОУ СОШ 3"
                  />
                  {showSuggestions ? (
                    <div
                      id="methodist-school-suggestions"
                      className="mp-suggest__menu"
                      role="listbox"
                      aria-label="Подходящие школы"
                    >
                      {schoolSuggestions.length ? (
                        schoolSuggestions.map((school) => (
                          <button
                            key={school.id}
                            id={`methodist-school-suggestion-${school.id}`}
                            type="button"
                            role="option"
                            aria-selected={activeSuggestion?.id === school.id}
                            className={`mp-suggest__item${
                              activeSuggestion?.id === school.id
                                ? " mp-suggest__item--active"
                                : ""
                            }`}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseEnter={() => setSuggestionIndex(schoolSuggestions.indexOf(school))}
                            onClick={() => chooseSchool(school.name)}
                          >
                            {school.name}
                          </button>
                        ))
                      ) : (
                        <div className="mp-suggest__empty">
                          Школы не найдены
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {schoolsData ? (
              <>
                <div className="mp-quick" role="group" aria-label="Быстрые фильтры">
                  {QUICK_FILTERS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={`mp-chip${schoolFilter === item.value ? " active" : ""}`}
                      aria-pressed={schoolFilter === item.value}
                      onClick={() =>
                        updateParams({
                          schoolFilter: item.value === "all" ? null : item.value,
                          schoolPage: null,
                        })
                      }
                    >
                      <span>{item.label}</span>
                      <span className="mp-chip__count">
                        {schoolsData.counts[item.countKey]}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="mp-table-wrap">
                  <table className="mp-table mp-table--schools">
                    <colgroup>
                      <col className="mp-col-school" />
                      <col className="mp-col-teachers" />
                      <col className="mp-col-coverage" />
                      <col className="mp-col-cards" />
                      <col className="mp-col-last" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th aria-sort={schoolSort === "name" ? (schoolOrder === "asc" ? "ascending" : "descending") : "none"}>
                          {sortButton("name", "Школа")}
                        </th>
                        <th aria-sort={schoolSort === "teachers" ? (schoolOrder === "asc" ? "ascending" : "descending") : "none"}>
                          {sortButton("teachers", "Педагогов", "Педагогов с предметами методиста")}
                        </th>
                        <th aria-sort={schoolSort === "coverage" ? (schoolOrder === "asc" ? "ascending" : "descending") : "none"}>
                          {sortButton("coverage", "Охват", "Доля педагогов с хотя бы одной картой за учебный год")}
                        </th>
                        <th aria-sort={schoolSort === "cards" ? (schoolOrder === "asc" ? "ascending" : "descending") : "none"}>
                          {sortButton("cards", "Карт", "Количество карт за учебный год")}
                        </th>
                        <th aria-sort={schoolSort === "last" ? (schoolOrder === "asc" ? "ascending" : "descending") : "none"}>
                          {sortButton("last", "Последняя оценка")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {schoolsData.items.map((school) => {
                        const noTeachers = school.teachersCount === 0;
                        const noCards = !noTeachers && school.cardsCount === 0;
                        return (
                          <tr
                            key={school.id}
                            className={
                              noCards
                                ? "mp-row mp-row--no-cards"
                                : noTeachers
                                  ? "mp-row mp-row--no-teachers"
                                  : "mp-row"
                            }
                          >
                            <td data-label="Школа">
                              <div className="mp-school-name">{school.schoolName}</div>
                              {noTeachers ? (
                                <span className="mp-badge mp-badge--neutral">
                                  Нет педагогов по предмету
                                </span>
                              ) : noCards ? (
                                <span className="mp-badge mp-badge--warning">
                                  Нет оценок за год
                                </span>
                              ) : null}
                            </td>
                            <td data-label="Педагогов">{school.teachersCount}</td>
                            <td data-label="Охват">
                              {noTeachers ? (
                                <span className="mp-muted">—</span>
                              ) : (
                                <div className="mp-coverage-cell">
                                  <div className="mp-coverage-cell__line">
                                    <strong>{school.coveragePercent ?? 0}%</strong>
                                    <span>
                                      {coverageLabel(
                                        school.evaluatedTeachers,
                                        school.teachersCount,
                                      )}
                                    </span>
                                  </div>
                                  <span
                                    className="mp-progress"
                                    role="progressbar"
                                    aria-label={`Охват педагогов: ${school.schoolName}`}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={school.coveragePercent ?? 0}
                                  >
                                    <span
                                      className="mp-progress__bar"
                                      style={{ width: `${school.coveragePercent ?? 0}%` }}
                                    />
                                  </span>
                                </div>
                              )}
                            </td>
                            <td data-label="Карт">
                              {school.cardsCount > 0 ? (
                                <button
                                  type="button"
                                  className="mp-count-link"
                                  onClick={() => openSchoolCards(school)}
                                  aria-label={`Открыть ${school.cardsCount} карт школы ${school.schoolName}`}
                                >
                                  {school.cardsCount}
                                </button>
                              ) : (
                                <span className="mp-count-zero">0</span>
                              )}
                            </td>
                            <td data-label="Последняя оценка">
                              {formatCardDate(school.lastCardAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {schoolsData.items.length === 0 ? (
                  <p className="mp-empty">Школы по выбранным условиям не найдены.</p>
                ) : null}

                <TablePagination
                  page={schoolPage}
                  limit={limit}
                  total={schoolsData.pagination.total}
                  disabled={loadingData}
                  onPageChange={(next) =>
                    updateParams({ schoolPage: String(next) })
                  }
                  onLimitChange={(next) => {
                    updateParams({
                      limit: String(next),
                      schoolPage: null,
                      cardsPage: null,
                    });
                  }}
                />
              </>
            ) : loadingData ? (
              <p className="mp-loading">Загрузка...</p>
            ) : null}
          </>
        ) : (
          <>
            <div className="mp-filters">
              <label className="mp-field mp-field--search">
                <span>Поиск</span>
                <input
                  className="form-input"
                  type="search"
                  value={cardSearch}
                  onChange={(event) =>
                    updateParams({
                      cardSearch: event.target.value || null,
                      cardsPage: null,
                    })
                  }
                  placeholder="ФИО педагога или тема урока"
                />
              </label>
              <label className="mp-field">
                <span>Школа</span>
                <select
                  className="form-input"
                  value={scopedSchoolId ? String(scopedSchoolId) : ""}
                  onChange={(event) =>
                    updateParams({
                      schoolId: event.target.value || null,
                      cardsPage: null,
                    })
                  }
                >
                  <option value="">Все школы</option>
                  {(cardsListData?.schoolOptions ?? []).map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name}
                    </option>
                  ))}
                </select>
              </label>
              {(cardsListData?.subjectOptions.length ?? 0) > 1 ? (
                <label className="mp-field">
                  <span>Предмет</span>
                  <select
                    className="form-input"
                    value={scopedSubjectId ? String(scopedSubjectId) : ""}
                    onChange={(event) =>
                      updateParams({
                        subjectId: event.target.value || null,
                        cardsPage: null,
                      })
                    }
                  >
                    <option value="">Все предметы</option>
                    {(cardsListData?.subjectOptions ?? []).map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.title}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="mp-field">
                <span>Тип карты</span>
                <select
                  className="form-input"
                  value={cardType ?? ""}
                  onChange={(event) =>
                    updateParams({
                      cardType: event.target.value || null,
                      cardsPage: null,
                    })
                  }
                >
                  <option value="">Все типы</option>
                  <option value="full">Комплексная</option>
                  <option value="method">Методическая</option>
                </select>
              </label>
              <label className="mp-field mp-field--year">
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
              {cardSearch || scopedSchoolId || scopedSubjectId || cardType ? (
                <button
                  type="button"
                  className="btn btn-ghost mp-reset"
                  onClick={resetCardFilters}
                >
                  Сбросить фильтры
                </button>
              ) : null}
            </div>

            {cardsListData ? (
              <>
                <p className="mp-group-summary">
                  Педагоги: {cardsListData.pagination.total} · Карты: {cardsListData.totalCards}
                </p>
                <div className="mp-teacher-groups">
                  {cardsListData.groups.map((group) => {
                    const groupKey = `${group.teacherId}:${group.schoolId}`;
                    const expanded = expandedTeachers.has(groupKey);
                    const groupId = `mp-teacher-cards-${group.teacherId}-${group.schoolId}`;
                    return (
                      <section key={groupKey} className="mp-teacher-group">
                        <button
                          type="button"
                          className="mp-teacher-group__head"
                          aria-expanded={expanded}
                          aria-controls={groupId}
                          onClick={() => toggleTeacherGroup(groupKey)}
                        >
                          <span className="mp-teacher-group__chevron" aria-hidden="true">
                            {expanded ? "▾" : "▸"}
                          </span>
                          <span className="mp-teacher-group__main">
                            <strong>{group.teacherName}</strong>
                            <span>
                              {group.schoolName}
                              {showSubjectColumn && group.disciplines.length
                                ? ` · ${group.disciplines.join(", ")}`
                                : ""}
                            </span>
                          </span>
                          <span className="mp-teacher-group__stat">
                            Карт: <strong>{group.cardsCount}</strong>
                          </span>
                          <span className="mp-teacher-group__stat">
                            Последняя: <strong>{formatCardDate(group.lastCard.date)}</strong>
                          </span>
                          <span className="mp-teacher-group__stat">
                            Итог: <strong>{group.lastCard.score.percent}%</strong> ·{" "}
                            {cardTypeLabel(group.lastCard.cardType)}
                          </span>
                        </button>

                        {expanded ? (
                          <div id={groupId} className="mp-teacher-group__cards">
                            <div className="mp-table-wrap">
                              <table className="mp-table mp-table--cards">
                                <thead>
                                  <tr>
                                    <th>Дата</th>
                                    {showSubjectColumn ? <th>Предмет</th> : null}
                                    <th>Тема урока</th>
                                    <th>Класс</th>
                                    <th>Тип</th>
                                    <th>Итог</th>
                                    <th>
                                      <span className="mp-visually-hidden">Действие</span>
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {group.cards.map((card) => (
                                    <tr key={card.id} className="mp-row">
                                      <td data-label="Дата">{formatCardDate(card.date)}</td>
                                      {showSubjectColumn ? (
                                        <td data-label="Предмет">{card.discipline}</td>
                                      ) : null}
                                      <td data-label="Тема урока">{card.theme || "Без темы"}</td>
                                      <td data-label="Класс">{card.classLabel || "—"}</td>
                                      <td data-label="Тип">
                                        <span className={`mp-type mp-type--${card.cardType}`}>
                                          {cardTypeLabel(card.cardType)}
                                        </span>
                                      </td>
                                      <td data-label="Итог">
                                        <div className="mp-score">
                                          <strong>{card.score.percent}%</strong>
                                          <span>
                                            {card.score.sum} из {card.score.max} баллов
                                          </span>
                                        </div>
                                      </td>
                                      <td data-label="Действие">
                                        <Link
                                          to={`/methodist/${view === "my" ? "my-cards" : "cards"}/${card.id}?${searchParams.toString()}`}
                                          className="mp-open"
                                          aria-label={`Открыть карту: ${card.teacherName}, ${card.theme || "без темы"}`}
                                        >
                                          Открыть карту
                                        </Link>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ) : null}
                      </section>
                    );
                  })}
                </div>

                {cardsListData.groups.length === 0 ? (
                  <p className="mp-empty">
                    {view === "my"
                      ? "Вы ещё не создавали оценки по выбранным условиям."
                      : "Педагоги по выбранным условиям не найдены."}
                  </p>
                ) : null}

                <TablePagination
                  page={cardsPage}
                  limit={limit}
                  total={cardsListData.pagination.total}
                  disabled={loadingData}
                  onPageChange={(next) =>
                    updateParams({ cardsPage: String(next) })
                  }
                  onLimitChange={(next) => {
                    updateParams({
                      limit: String(next),
                      schoolPage: null,
                      cardsPage: null,
                    });
                  }}
                />
              </>
            ) : loadingData ? (
              <p className="mp-loading">Загрузка...</p>
            ) : null}
          </>
        )}
      </div>
    </CabinetLayout>
  );
}
