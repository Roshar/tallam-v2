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
          <div>
            <h2 id="teacher-import-title" className="modal-card__title">
              Импорт работников из Excel
            </h2>
            <p className="import-modal__subtitle">
              Загрузите базу работников одним файлом. Сначала проверка - потом
              запись.
            </p>
          </div>
          <button type="button" className="modal-card__close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="modal-form import-modal__body">
          {error ? <div className="alert alert-error">{error}</div> : null}

          <section className="import-modal__section">
            <div className="import-modal__section-head">
              <div>
                <h3>1. Скачайте шаблон</h3>
                <p>
                  Заполните лист «Работники». Обязательные поля отмечены
                  звёздочкой, справочники - на отдельном листе.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost import-modal__small-btn"
                onClick={() => void api.downloadWorkerImportTemplate()}
              >
                <DownloadIcon />
                Шаблон Excel
              </button>
            </div>
          </section>

          <section className="import-modal__section">
            <div className="import-modal__section-head">
              <div>
                <h3>2. Проект и файл</h3>
                <p>Все новые работники попадут в выбранный проект.</p>
              </div>
            </div>

            <label className="import-modal__field">
              <span>Проект</span>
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

            <label className="import-modal__dropzone">
              <input
                type="file"
                accept=".xlsx"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setValidation(null);
                  setImported(null);
                  setError("");
                }}
              />
              <span className="import-modal__dropzone-icon">
                <UploadIcon />
              </span>
              <span className="import-modal__dropzone-text">
                <strong>
                  {file ? file.name : "Выберите Excel-файл или перетащите сюда"}
                </strong>
                <small>
                  {file
                    ? "Файл выбран. Нажмите «Проверить файл»."
                    : "Формат .xlsx, размер до 5 МБ"}
                </small>
              </span>
            </label>
          </section>

          {validation ? (
            validation.ok ? (
              <div className="alert alert-success">
                <strong>Проверка пройдена.</strong> Строк к импорту:{" "}
                {validation.valid}. Ошибок и дублей нет.
              </div>
            ) : (
              <div className="alert alert-error">
                <strong>Файл не прошёл проверку.</strong> Ошибок:{" "}
                {validation.errors.length}. Исправьте их и проверьте снова.
                <ul className="import-modal__errors">
                  {validation.errors.slice(0, 20).map((item, index) => (
                    <li key={`${item.row}-${index}`}>
                      Строка {item.row}: {item.message}
                    </li>
                  ))}
                </ul>
                {validation.errors.length > 20 ? (
                  <p>Показаны первые 20 ошибок.</p>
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
                    <strong>{row.fio}</strong> - {row.position} (
                    {row.disciplines})
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {imported !== null ? (
            <div className="alert alert-success">
              Импортировано работников: <strong>{imported}</strong>. Список
              обновлён.
            </div>
          ) : null}
        </div>

        <div className="import-modal__actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Закрыть
          </button>
          <div className="import-modal__actions-right">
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
    </div>
  );
}
