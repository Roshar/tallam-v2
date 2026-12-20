import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { CabinetLayout } from "../components/Layout";
import { TablePagination } from "../components/TablePagination";
import { api } from "../api/client";
import type { MethodistSchoolsResponse, WorkersPageLimit } from "../types/school";

function formatCardDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "short" }).format(date);
}

export function MethodistCabinetPage() {
  const { user, loading, logout } = useAuth();
  const [data, setData] = useState<MethodistSchoolsResponse | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<WorkersPageLimit>(20);
  const [loadingSchools, setLoadingSchools] = useState(true);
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
    setLoadingSchools(true);
    setError("");
    api
      .methodistSchools({ page, limit, search })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingSchools(false);
      });
    return () => {
      active = false;
    };
  }, [page, limit, search, user?.accountType]);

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

  return (
    <CabinetLayout
      roleLabel="Методист"
      userEmail={user.email}
      onLogout={() => void logout()}
      menu={[
        { id: "schools", label: "Школы", active: true },
        { id: "cards", label: "Проверка карт", disabled: true, soon: true },
      ]}
    >
      <div className="methodist-page">
        <header className="methodist-page__header">
          <p className="methodist-page__eyebrow">Кабинет методиста</p>
          <h2 className="page-title">Школы</h2>
          <p className="page-subtitle">
            {fullName || user.email}
            {data?.area ? ` · ${data.area}` : ""}
          </p>
        </header>

        {error ? <div className="alert alert-error">{error}</div> : null}

        {data ? (
          <>
            <div className="methodist-chips">
              <span className="methodist-chips__label">Ваши предметы:</span>
              {data.subjects.length ? (
                data.subjects.map((subject) => (
                  <span className="methodist-chips__item" key={subject}>
                    {subject}
                  </span>
                ))
              ) : (
                <span className="methodist-chips__empty">не назначены</span>
              )}
            </div>

            {!data.subjects.length ? (
              <div className="alert alert-error">
                У учётной записи не назначены предметы. Показатели по школам
                будут нулевыми - обратитесь к администрации.
              </div>
            ) : null}

            <div className="methodist-summary">
              <div className="methodist-summary__card">
                <span>Школ в районе</span>
                <strong>{data.summary.schools}</strong>
              </div>
              <div className="methodist-summary__card">
                <span>Педагогов по предметам</span>
                <strong>{data.summary.teachers}</strong>
              </div>
              <div className="methodist-summary__card">
                <span>Карт по предметам</span>
                <strong>{data.summary.cards}</strong>
              </div>
            </div>

            <div className="methodist-toolbar">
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
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Школа</th>
                    <th>Педагогов по предметам</th>
                    <th>Карт по предметам</th>
                    <th>Последняя оценка</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((school) => (
                    <tr key={school.id}>
                      <td>
                        <strong>{school.schoolName}</strong>
                      </td>
                      <td>{school.teachersCount}</td>
                      <td>{school.cardsCount}</td>
                      <td>{formatCardDate(school.lastCardAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {loadingSchools ? (
              <p className="page-subtitle">Загрузка списка...</p>
            ) : data.items.length === 0 ? (
              <p className="page-subtitle">
                В вашем районе школы по этому запросу не найдены.
              </p>
            ) : null}

            <TablePagination
              page={page}
              limit={limit}
              total={data.pagination.total}
              disabled={loadingSchools}
              onPageChange={setPage}
              onLimitChange={(value) => {
                setLimit(value);
                setPage(1);
              }}
            />
          </>
        ) : loadingSchools ? (
          <p className="page-subtitle">Загрузка...</p>
        ) : null}
      </div>
    </CabinetLayout>
  );
}
