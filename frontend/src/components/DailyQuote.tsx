import { getQuoteDateLabel } from "../data/dailyQuotes";
import { useDailyQuote } from "../hooks/useDailyQuote";
import { useI18n } from "../i18n/I18nContext";

export function DailyQuote() {
  const { language, t } = useI18n();
  const { quote, date, dateKey } = useDailyQuote();

  return (
    <figure className="ts-quote">
      <svg
        className="ts-quote__mark"
        viewBox="0 0 52 42"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ts-quote-gradient" x2="0.8" y2="1">
            <stop offset="0" className="ts-quote__stop-start" />
            <stop offset="1" className="ts-quote__stop-end" />
          </linearGradient>
        </defs>
        <path
          fill="url(#ts-quote-gradient)"
          d="M22 1C8 3 1 14 1 29a11 11 0 1 0 12-11c1-5 5-9 10-11zM49 1C35 3 28 14 28 29a11 11 0 1 0 12-11c1-5 5-9 10-11z"
        />
      </svg>
      <p className="ts-quote__eyebrow">
        <span>{t("Цитата дня")}</span>
        <time dateTime={dateKey}>{getQuoteDateLabel(date, language)}</time>
      </p>
      <blockquote className="ts-quote__text" lang="ru">
        {quote.text}
      </blockquote>
      <figcaption className="ts-quote__byline">
        <span className="ts-quote__author">{quote.author}</span>
        <a
          className="ts-quote__source"
          href={quote.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {quote.source}
          <span aria-hidden="true"> ↗</span>
        </a>
      </figcaption>
    </figure>
  );
}
