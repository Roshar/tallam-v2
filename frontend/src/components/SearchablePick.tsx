import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

export interface SearchablePickOption {
  id: string;
  label: string;
  hint?: string;
}

interface SearchablePickProps {
  id: string;
  label: string;
  value: string;
  query: string;
  options: SearchablePickOption[];
  onQueryChange: (value: string) => void;
  onSelect: (option: SearchablePickOption) => void;
  onClear: () => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
}

const MAX_RESULTS = 8;

function normalizeSearchText(value: string): string {
  return value
    .toLocaleLowerCase("ru")
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function SearchablePick({
  id,
  label,
  value,
  query,
  options,
  onQueryChange,
  onSelect,
  onClear,
  placeholder = "Начните вводить",
  emptyText = "Ничего не найдено",
  disabled = false,
}: SearchablePickProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = `${id}-listbox`;
  const selected = options.find((option) => option.id === value);
  const normalizedQuery = normalizeSearchText(query);
  const selectedLabelActive = Boolean(
    value && selected && query.trim() === selected.label.trim(),
  );
  const effectiveQuery = selectedLabelActive ? "" : normalizedQuery;
  const filtered = useMemo(
    () =>
      options.filter((option) => {
        if (!effectiveQuery) return true;
        const haystack = normalizeSearchText(
          `${option.label} ${option.hint ?? ""}`,
        );
        return effectiveQuery
          .split(" ")
          .filter(Boolean)
          .every((token) => haystack.includes(token));
      }),
    [effectiveQuery, options],
  );
  const suggestions = filtered.slice(0, MAX_RESULTS);
  const active = open ? suggestions[activeIndex] : undefined;
  const moreCount = Math.max(0, filtered.length - suggestions.length);

  useEffect(() => {
    if (activeIndex >= suggestions.length) setActiveIndex(0);
  }, [activeIndex, suggestions.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function choose(option: SearchablePickOption) {
    onSelect(option);
    setOpen(false);
    setActiveIndex(0);
    inputRef.current?.blur();
  }

  function clear() {
    onClear();
    setActiveIndex(0);
    setOpen(true);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((index) =>
        suggestions.length ? (index + 1) % suggestions.length : 0,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((index) =>
        suggestions.length
          ? (index - 1 + suggestions.length) % suggestions.length
          : 0,
      );
    } else if (event.key === "Enter") {
      if (open && active) {
        event.preventDefault();
        choose(active);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className="mp-pick" ref={rootRef}>
      <label htmlFor={id} className="mp-pick__label">
        {label}
      </label>
      <div className="mp-pick__input-wrap">
        <input
          id={id}
          ref={inputRef}
          className="form-input mp-pick__input"
          type="text"
          value={query}
          placeholder={disabled ? "Сначала выберите школу" : placeholder}
          disabled={disabled}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={active ? `${id}-option-${active.id}` : undefined}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={(event) => {
            setOpen(true);
            setActiveIndex(0);
            event.currentTarget.select();
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />
        {query ? (
          <button
            type="button"
            className="mp-pick__clear"
            aria-label={`Очистить: ${label}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={clear}
          >
            ×
          </button>
        ) : null}
      </div>

      {open && !disabled ? (
        <div id={listboxId} className="mp-pick__menu" role="listbox" aria-label={label}>
          {suggestions.length ? (
            <>
              {suggestions.map((option, index) => (
                <button
                  key={option.id}
                  id={`${id}-option-${option.id}`}
                  type="button"
                  role="option"
                  aria-selected={active?.id === option.id}
                  className={`mp-pick__option${
                    active?.id === option.id ? " mp-pick__option--active" : ""
                  }`}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(option)}
                >
                  <span className="mp-pick__option-title">{option.label}</span>
                  {option.hint ? (
                    <span className="mp-pick__option-hint">{option.hint}</span>
                  ) : null}
                </button>
              ))}
              {moreCount > 0 ? (
                <div className="mp-pick__more">
                  Показаны первые {suggestions.length} из {filtered.length}.
                  Уточните запрос.
                </div>
              ) : null}
            </>
          ) : (
            <div className="mp-pick__empty">{emptyText}</div>
          )}
        </div>
      ) : null}
    </div>
  );
}
