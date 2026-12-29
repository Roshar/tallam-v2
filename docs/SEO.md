# SEO и публичное описание Tallam

Локальная доработка от 29.12.2026, DeepSeek Harness. Прод не изменялся; серверный шаг с `www` и 404 описан ниже отдельно.

Исходный аудит: `reports/tallam-seo-audit-2026-12-29/report/REPORT.md`.

## Что теперь есть

### Публичное описание

- `/about/` - русская статическая страница: что такое Tallam, для кого, возможности, как устроена работа, регион и вопросы.
- `/en/about/` - английская версия с тем же содержанием.
- Обе страницы - полноценный HTML в исходном ответе сервера, без ожидания JavaScript и без авторизации. Тексты доступны роботу сразу.
- На страницах есть `title`, `description`, `canonical`, `hreflang` (`ru`, `en`, `x-default`), Open Graph, Twitter Card, JSON-LD (`Organization`, `WebSite`, `WebPage`, `SoftwareApplication`, `FAQPage`), один `h1`, семантические разделы и ссылки.
- Регион в публичном описании: Чеченская Республика.
- Страницы адаптивны (360/1280 px), поддерживают светлую и тёмную тему по тому же `tallam-theme`, что и приложение: `auto` использует вечернее правило 18:00-07:00.
- На странице входа появилась ссылка «О платформе и возможностях» (`About the platform and its features` в EN). Она ведёт на RU/EN-версию публичной страницы.

### Индексация

- `frontend/public/robots.txt`: разрешает публичные страницы, закрывает `/api/`, `/school/`, `/admin/`, `/methodist/`, `/status`; указывает sitemap.
- `frontend/public/sitemap.xml`: только `/about/` и `/en/about/`, с `lastmod` и `xhtml:link` alternates.
- SPA-оболочка (`frontend/index.html`) помечена `noindex, follow`: это вход и приватные кабинеты с общей HTML-заготовкой. Публичное описание теперь живёт на `/about/`, а не на `/auth`.
- `/about/` и `/en/about/` - `index, follow`; их canonical ведёт на `https://tallam.ru`.

### Файлы

- `frontend/public/about/index.html`
- `frontend/public/en/about/index.html`
- `frontend/public/seo-landing.css`
- `frontend/public/robots.txt`
- `frontend/public/sitemap.xml`
- `frontend/public/tallam-og-ru.png`, `frontend/public/tallam-og-en.png`
- `frontend/index.html` - title, description, noindex, canonical, Open Graph/Twitter.
- `frontend/src/pages/LoginPage.tsx`, `frontend/src/i18n/en.ts` - ссылка на публичную страницу.
- `frontend/public/site.webmanifest` - полное описание.
- `frontend/vite.config.ts` - dev/preview отдают `/about/` и `/en/about/` как `index.html` из соответствующего каталога; прод это делает nginx.

## Как проверено

- `npm run build` - exit 0.
- Chrome 360 и 1280 px, светлая и тёмная темы, RU и EN: `h1` один, title/description/canonical/hreflang/JSON-LD на месте, горизонтального overflow нет, ошибок страницы нет.
- Ссылка со страницы входа открывает нужную языковую версию `/about/`; на `/auth` стоит `noindex`, на лендинге - `index`.
- `robots.txt` отдаётся как `text/plain`, `sitemap.xml` - как XML; все URL из sitemap доступны.
- `robots.txt` не отдаёт HTML главной; sitemap не отдаёт HTML.

Полный отчёт, снимки и логи: `reports/tallam-seo-improvements-2026-12-29/report/`.

## Серверный шаг после согласования выкатки

Код уже даёт canonical для страниц и `noindex` для SPA, но два серверных пункта аудита требуют nginx:

1. **301 с `https://www.tallam.ru` на `https://tallam.ru`.** Сейчас оба хоста отдают 200, хотя canonical на лендинге уже указывает на основной домен. В `server`-блоке 443 (где `server_name` содержит `www.tallam.ru`) добавить до `location`: `if ($host = www.tallam.ru) { return 301 https://tallam.ru$request_uri; }`. В блоке 80 существующий редирект `if ($host = www.tallam.ru)` сейчас ведёт на `https://$host$request_uri`; заменить цель на `https://tallam.ru$request_uri`. Перед reload обязательно `nginx -t`. Это проще, чем отдельный server-блок, и не меняет сертификат.
2. **Настоящий 404 для неизвестных путей.** Сейчас `try_files $uri $uri/ /index.html;` отдаёт 200 на любой неизвестный URL; после JS он ведёт на `/auth`. Пока все SPA-адреса закрыты `noindex`, но для чистого HTTP-статуса нужно отдельное правило для не-SPA путей или отдельный allowlist маршрутов; это менять только после проверки всех вложенных маршрутов, чтобы не сломать прямые ссылки.

Дополнительно на сервере можно отдавать `site.webmanifest` с `application/manifest+json` вместо `application/octet-stream`. Это не блокирующий SEO-пункт.

После выкатки:

- проверить `curl -I https://www.tallam.ru/` - ожидается 301 на apex;
- проверить `https://tallam.ru/robots.txt`, `https://tallam.ru/sitemap.xml`, `https://tallam.ru/about/`, `https://tallam.ru/en/about/`;
- в Яндекс.Вебмастере и Google Search Console подтвердить сайт, проверить sitemap и запросить переобход `/about/` и `/en/about/`;
- обновить устаревшие внешние описания, в том числе карточку справочника с неверной рубрикой «отделочные работы»; без правки этих площадок результат не изменится мгновенно.

## Что не сделано в этой локальной правке

- Не менялись nginx, DNS, Сервер и продовые данные.
- Не добавлялись коды подтверждения Google/Яндекса: их нужно получить в кабинетах владельца.
- Не проводился внешний массовый обход/покупка ссылок.
