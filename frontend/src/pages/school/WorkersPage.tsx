import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import { TeacherFormModal } from "../../components/TeacherFormModal";
import { TeacherImportModal } from "../../components/TeacherImportModal";
import { TablePagination } from "../../components/TablePagination";
import { TeachersTable } from "../../components/TeachersTable";
import { useSchool } from "../../context/SchoolContext";
import type { TeacherListItem, WorkersPageLimit } from "../../types/school";

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 16V4" />
      <path d="m8 8 4-4 4 4" />
      <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4v12" />
      <path d="m8 12 4 4 4-4" />
      <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

export function WorkersPage() {
  const { profile } = useSchool();
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<WorkersPageLimit>(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.schoolWorkers({ page, limit });
      setTeachers(data.teachers);
      setTotal(data.total);
      if (data.page !== page) {
        setPage(data.page);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);

  async function handleExport() {
    setExporting(true);
    setError("");
    try {
      await api.downloadWorkersBank();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка экспорта");
    } finally {
      setExporting(false);
    }
  }

  function handleLimitChange(nextLimit: WorkersPageLimit) {
    setLimit(nextLimit);
    setPage(1);
  }

  return (
    <>
      <div className="card">
        <div className="card-body">
          <div className="workers-header">
            <div className="workers-header__main">
              <h2 className="workers-header__school">
                {profile?.schoolName ?? "Загрузка..."}
              </h2>
              <h3 className="workers-header__title">
                Общий список педагогических работников ОО
              </h3>
              <div className="workers-header__meta">
                <p>Город/Район: {profile?.areaName ?? "—"}</p>
                <p>Электронный адрес: {profile?.email ?? "—"}</p>
              </div>
            </div>

            <div className="workers-header__actions">
              <button
                type="button"
                className="excel-import-btn"
                onClick={() => setImportOpen(true)}
              >
                <span className="excel-import-btn__icon">
                  <UploadIcon />
                </span>
                <span>Импорт из Excel</span>
              </button>
              <button
                type="button"
                className="excel-export-btn"
                onClick={() => void handleExport()}
                disabled={exporting || loading}
              >
                <span className="excel-export-btn__icon">
                  <DownloadIcon />
                </span>
                <span>
                  {exporting
                    ? "Формирование..."
                    : "Сформировать банк данных педагогов"}
                </span>
              </button>
            </div>
          </div>

          <div className="workers-toolbar">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setModalOpen(true)}
            >
              Добавить работника в базу ОО
            </button>
          </div>

          {error ? <div className="alert alert-error">{error}</div> : null}

          {loading ? (
            <p className="page-subtitle">Загрузка списка...</p>
          ) : (
            <>
              <TeachersTable
                teachers={teachers}
                rowOffset={(page - 1) * limit}
                viewBasePath="/school/workers"
                showProjectStatus
                emptyMessage="В базе пока нет работников."
              />

              <TablePagination
                page={page}
                limit={limit}
                total={total}
                disabled={loading}
                onPageChange={setPage}
                onLimitChange={handleLimitChange}
              />
            </>
          )}
        </div>
      </div>

      <TeacherFormModal
        mode="create"
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => void loadTeachers()}
      />

      <TeacherImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          setImportOpen(false);
          void loadTeachers();
        }}
      />
    </>
  );
}
