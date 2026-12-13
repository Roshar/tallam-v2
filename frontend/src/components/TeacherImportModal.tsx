import { useEffect, useState } from "react";
import { api } from "../api/client";
import type {
  ImportValidation,
  WorkerFormOptions,
} from "../types/school";

interface TeacherImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

export function TeacherImportModal({
  open,
  onClose,
  onImported,
}: TeacherImportModalProps) {
  const [options, setOptions] = useState<WorkerFormOptions | null>(null);
  const [projectId, setProjectId] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<ImportValidation | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setFile(null);
    setValidation(null);
    setImported(null);
    api
      .schoolWorkerFormOptions()
      .then((data) => {
        setOptions(data);
        setProjectId((current) => current || data.projects[0]?.id || 0);
      })
      .catch((err: Error) => setError(err.message));
  }, [open]);

  if (!open) return null;

  async function checkFile() {
    if (!file || !projectId) return;
    setChecking(true);
    setError("");
    setImported(null);
    try {
      setValidation(await api.validateWorkerImport(file, projectId));
    } catch (err) {
      setValidation(null);
      setError(err instanceof Error ? err.message : "Не удалось проверить файл");
    } finally {
      setChecking(false);
    }
  }

  async function importFile() {
    if (!file || !projectId || !validation?.ok) return;
    setImporting(true);
    setError("");
    try {
      const result = await api.importWorkerFile(file, projectId);
      setImported(result.imported);
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось импортировать");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card import-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="teacher-import-title"
      >
        <div className="modal-card__header">
          <h2 id="teacher-import-title" className="modal-card__title">
            Импорт работников из Excel
          </h2>
          <button type="button" className="modal-card__close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="modal-form">
          <p className="page-subtitle">
            Скачайте шаблон, заполните его и проверьте файл до импорта. Если в
            файле есть ошибки или дубли, импорт не начнётся.
          </p>

          <div className="import-modal__row">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void api.downloadWorkerImportTemplate()}
            >
              Скачать шаблон Excel
            </button>
          </div>

          <label>
            <span>Проект для новых работников</span>
            <select
              className="form-input"
              value={projectId}
              onChange={(event) => {
                setProjectId(Number(event.target.value));
                setValidation(null);
              }}
            >
              {(options?.projects ?? []).map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Файл Excel (.xlsx, до 5 МБ)</span>
            <input
              className="form-input"
              type="file"
              accept=".xlsx"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setValidation(null);
                setImported(null);
                setError("");
              }}
            />
          </label>

          {error ? <div className="alert alert-error">{error}</div> : null}

          {validation ? (
            validation.ok ? (
              <div className="alert alert-success">
                Проверка пройдена: {validation.valid} строк, ошибок и дублей
                нет. Можно импортировать.
              </div>
            ) : (
              <div className="alert alert-error">
                Найдено ошибок: {validation.errors.length}. Импорт не начнётся,
                пока они не исправлены.
                <ul className="import-modal__errors">
                  {validation.errors.slice(0, 30).map((item, index) => (
                    <li key={`${item.row}-${index}`}>
                      Строка {item.row}: {item.message}
                    </li>
                  ))}
                </ul>
                {validation.errors.length > 30 ? (
                  <p>Показаны первые 30 ошибок.</p>
                ) : null}
              </div>
            )
          ) : null}

          {validation?.ok && validation.preview.length ? (
            <div className="import-modal__preview">
              <h3>Предпросмотр</h3>
              <ul>
                {validation.preview.map((row) => (
                  <li key={row.row}>
                    {row.fio} - {row.position} ({row.disciplines})
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {imported !== null ? (
            <div className="alert alert-success">
              Импортировано работников: {imported}. Список обновлён.
            </div>
          ) : null}
        </div>

        <div className="modal-form import-modal__actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Закрыть
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!file || !projectId || checking || importing}
            onClick={() => void checkFile()}
          >
            {checking ? "Проверка..." : "Проверить файл"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!file || !projectId || !validation?.ok || importing}
            onClick={() => void importFile()}
          >
            {importing ? "Импорт..." : "Импортировать"}
          </button>
        </div>
      </div>
    </div>
  );
}
