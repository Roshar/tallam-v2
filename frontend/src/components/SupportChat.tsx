import { FormEvent, useEffect, useRef, useState } from "react";
import type { SupportAuthorRole, SupportMessage } from "../types/school";

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

interface SupportChatProps {
  viewerRole: SupportAuthorRole;
  messages: SupportMessage[];
  emptyText: string;
  value: string;
  sending: boolean;
  error: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  allowAttachments?: boolean;
  files?: File[];
  onFilesChange?: (files: File[]) => void;
}

export function SupportChat({
  viewerRole,
  messages,
  emptyText,
  value,
  sending,
  error,
  onChange,
  onSubmit,
  allowAttachments = false,
  files = [],
  onFilesChange,
}: SupportChatProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [attachError, setAttachError] = useState("");

  useEffect(() => {
    const node = listRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messages.length]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  function addFiles(selected: FileList | null) {
    if (!selected || !onFilesChange) return;
    setAttachError("");
    const next = [...files];
    for (const file of Array.from(selected)) {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        setAttachError("Можно приложить только PNG, JPEG или WebP");
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setAttachError("Каждый файл должен быть до 5 МБ");
        continue;
      }
      if (next.length >= 3) {
        setAttachError("Можно приложить не больше 3 скриншотов");
        break;
      }
      next.push(file);
    }
    onFilesChange(next);
  }

  const attachmentBase =
    viewerRole === "admin"
      ? "/api/admin/feedback/attachments"
      : "/api/school/feedback/attachments";

  return (
    <div className="support-chat">
      <div className="support-chat__list" ref={listRef}>
        {messages.length === 0 ? (
          <p className="support-chat__empty">{emptyText}</p>
        ) : (
          messages.map((item) => {
            const mine = item.authorRole === viewerRole;
            return (
              <article
                key={item.id}
                className={`support-chat__bubble${mine ? " support-chat__bubble--mine" : ""}`}
              >
                <p className="support-chat__meta">
                  {item.authorRole === "admin" ? "Администрация" : "Школа"}
                  <time dateTime={item.createdAt}>
                    {formatDateTime(item.createdAt)}
                  </time>
                </p>
                <p className="support-chat__text">{item.message}</p>
                {item.attachments?.length ? (
                  <div className="support-chat__attachments">
                    {item.attachments.map((attachment) => (
                      <a
                        key={attachment.id}
                        href={`${attachmentBase}/${attachment.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {attachment.originalName}
                      </a>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <form className="support-chat__form" onSubmit={handleSubmit}>
        <label className="form-label" htmlFor="support-message">
          Сообщение
        </label>
        <textarea
          id="support-message"
          className="form-input support-chat__textarea"
          rows={4}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Напишите отзыв, пожелание или вопрос"
        />
        {allowAttachments ? (
          <div className="support-chat__attach">
            <label className="support-chat__attach-btn">
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              Прикрепить скриншот
            </label>
            <small>До 3 файлов, до 5 МБ каждый: PNG, JPEG или WebP</small>
            {files.length ? (
              <ul className="support-chat__files">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`}>
                    <span>{file.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onFilesChange?.(files.filter((_, i) => i !== index))
                      }
                    >
                      Убрать
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {attachError ? (
              <div className="alert alert-error">{attachError}</div>
            ) : null}
          </div>
        ) : null}
        <button className="btn btn-primary" type="submit" disabled={sending}>
          {sending ? "Отправка..." : "Отправить"}
        </button>
      </form>
    </div>
  );
}
