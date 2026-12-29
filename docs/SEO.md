# SEO и публичное описание Tallam

Выкачено 29.12.2026, DeepSeek Harness: коммит `aa3fdd0`, тег `pre-seo-2026-12-29` (`a3821b0`), `DEPLOY_OK 20261229-214517`.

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

## Nginx на проде

Конфиг `/etc/nginx/sites-available/tallam` изменён 29.12.2026 после `nginx -t` и reload. Бэкап до правки: `/root/tallam-backups/tallam-nginx-before-seo-20261229.conf`. Diff хранится в `reports/tallam-seo-improvements-2026-12-29/report/nginx/tallam.nginx.patch`.

1. **301 с `www`.** HTTPS-блок возвращает `301 https://tallam.ru$request_uri` при `$host = www.tallam.ru`; в 80-блоке тот же адрес также ведёт сразу на apex. Запрос с query string сохраняет query.
2. **Настоящий 404.** `location /` использует `try_files $uri $uri/ @spa_fallback`. В fallback `map $uri $tallam_spa_route` разрешает только фактические клиентские маршруты из `App.tsx`; иначе `return 404`. Проверены все 50 статических и примерных динамических маршрутов: HTTP 200; неизвестные `/nope-xyz-404`, `/school/nope`, `/admin/nope` - 404.
3. **Manifest.** `/site.webmanifest` теперь отдаётся с `Content-Type: application/manifest+json`.

После выкатки проверено:

- `https://www.tallam.ru/about/` - 301 на `https://tallam.ru/about/`; `http://www.tallam.ru/` - 301 сразу на apex.
- `https://tallam.ru/robots.txt` - `text/plain`; `sitemap.xml` - `text/xml`; `/about/`, `/en/about/` - HTML 200.

## Что не сделано

- Яндекс.Вебмастер и Google Search Console: нет доступа для подтверждения и переобхода; это следующий шаг владельца.
- Устаревшие внешние описания (новости 2022 года, карточка справочника с неверной рубрикой «отделочные работы») не исправлялись.
- DNS и продовые данные не менялись.
- Не добавлялись коды подтверждения Google/Яндекса: их нужно получить в кабинетах владельца.
- Не проводился внешний массовый обход/покупка ссылок.
