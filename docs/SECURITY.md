# Базовая защита входа

## Что уже было

- Пароли хранятся в bcrypt (cost 10), сравнение через `bcrypt.compare`.
- На неверные данные - одинаковый ответ «Неверный логин или пароль», без подсказки, существует ли аккаунт.
- При успешном входе сессия пересоздается (`req.session.regenerate`), защита от фиксации сессии.
- Cookie: `HttpOnly`, `Secure` в production, `SameSite=Lax`.
- `app.set("trust proxy", 1)` - реальный IP клиента за nginx.
- Аккаунты со статусом `off` не пускаются.
- Все попытки входа пишутся в аудит, включая неудачные (`auth.login`, статус `failure`).
- Восстановление пароля: captcha и лимит запросов с одного IP.

## Ограничение перебора

Добавлено в ноябре 2026 после аварии.

### Приложение

`backend/src/middleware/login-rate-limit.ts`, подключен к `/api/auth/login` и `/api/accountant/login`.

- 10 неудачных попыток за 15 минут на пару «IP + логин»;
- 50 неудачных попыток за 15 минут на IP (перебор по разным логинам);
- считаются только ответы 401; успешный вход сбрасывает счетчик пары «IP + логин»;
- при превышении - 429 и JSON `{"error":"Слишком много попыток входа. Попробуйте позже."}` с `Retry-After`;
- счетчики в памяти процесса. У нас один процесс PM2, при рестарте счетчики обнуляются - для базовой защиты допустимо.

### Nginx

Файл `/etc/nginx/conf.d/login-rate-limit.conf`:

```nginx
map $uri $login_limit_key {
    default "";
    /api/auth/login $binary_remote_addr;
    /api/accountant/login $binary_remote_addr;
    /api/login $binary_remote_addr;
}

limit_req_zone $login_limit_key zone=login_limit:10m rate=30r/m;
limit_req_status 429;
```

В `location /api/` сайта tallam и в `location /` сайта taskflow добавлено:

```nginx
limit_req zone=login_limit burst=15 nodelay;
```

Для остальных URI ключ пустой, поэтому ограничение на них не действует. Nginx ловит всплески (например, скрипт с 20 запросами), приложение - точечный подбор пароля.

## Как проверить

1. 10 раз войти с неверным паролем - ответы 401, 11-й - 429 с сообщением.
2. С другого логина с того же IP вход не блокируется (лимит по паре, не по IP).
3. `/api/health` и остальные страницы не ограничиваются.
4. Через 15 минут счетчик сбрасывается; рестарт API тоже обнуляет счетчики.
5. В аудите видны неудачные попытки с email и IP.

## Ограничения и что дальше

- Счетчики в памяти: рестарт сбрасывает, распределенный перебор с разных IP не остановит полностью (но лимит на пару «IP + логин» и аудит помогают).
- Captcha на входе не включена; при необходимости можно переиспользовать captcha восстановления пароля после 5 неудач.
- 2FA для админа не включена.
- fail2ban сейчас банит только SSH; веб-правило можно добавить отдельно.

---

## Аудит 01.01.2027: доступ к AI-справкам, body-parser и заголовки

Проверка прода без пентеста и без изменения пользовательских данных. Коммиты `a329351`, `76faf5e`; `DEPLOY_OK 20270101-145459` и `20270101-145618`.

### Закрыто

1. **Чужая AI-справка.** `GET /api/school/ai/reports/:filename` проверяла только вхождение школы в AI-пилот. Теперь `canSchoolAccessAiReport` требует ссылку на exact `/api/school/ai/reports/<filename>` в **assistant-сообщении** диалога этой же школы. Пользовательское сообщение со ссылкой доступа не даёт. Для текущего файла predicate: школа 554 - true, 483 и 305 - false.
2. **Падение API от сжатого JSON.** `express.json({ inflate: false })`: сжатый запрос с хвостом даёт 415 до разбора, процесс не падает; health после проверки 200. Фронтенд отправляет несжатый JSON.
3. **Лишний заголовок** `X-Powered-By: Express` отключён.
4. **Заголовки nginx:** `Strict-Transport-Security: max-age=31536000`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`; `server_tokens off`. Проверены на `/`, `/about/`, `/api/health`, `/assets` и 404. Snippet: `/etc/nginx/snippets/tallam-security-headers.conf`; include добавлен в server и в два location, которые имеют собственный `add_header`.

### Что проверено и в порядке

- Без сессии админские, школьные и методистские API дают 401; school-сессия на админских и методистских API - 403.
- School-сессия не читает чужого педагога: чужие UUID и числовой ID - 404, своя запись - 200.
- School-сессия не читает чужую карту оценивания: cross-school teacher/card - 404, своя карта - 200.
- Cookie `smad`: HttpOnly, Secure, SameSite=Lax; при входе `session.regenerate`.
- Spoofed `X-Forwarded-For` не изменил IP в audit-log (trust proxy=1); CORS не отражает чужой Origin.
- Пароли - bcrypt; reset-токены - хэш, одноразовые; входные лимиты приложения и nginx действуют.
- Санитайзер комментариев пропускает только p/div/br/b/strong/i/em/u/ul/ol/li без атрибутов; проверены `<script>`, `onclick`, `onerror`, `<svg>`, `javascript:`.
- Текущий SQL mode не содержит `NO_BACKSLASH_ESCAPES`; пользовательские значения в SQL - параметры, динамические поля - allowlist.
- Снаружи недоступны 3306/4001/4010; MariaDB слушает 127.0.0.1; UFW active. Разрешены 22/80/443, а также 1500/1501 ispmanager (слушателей на них не было).
- `fail2ban` sshd-jail active (9 currently banned, 16691 failed). Сертификат TLS действителен до 02.02.2027, TLS 1.3; certbot.timer active.
- `.env` - 600 root, `backend/data` и `/var/backups/tallam` - 700 root; `.env` не в git.

### Остаточные риски, требуют решения владельца

1. **`SESSION_SECRET` и `SUBSCRIPTION_DATA_ENCRYPTION_KEY` сейчас совпадают и имеют длину 12 строчных букв.** Значения не выводились. Не менять ключ шифрования без миграции: нужно выпустить новый ключ и перешифровать `subscription_renewal_requests.customer_*` с бэкапом; `SESSION_SECRET` заменить отдельным случайным значением (выйдут все сессии).
2. **SSH:** `PermitRootLogin yes`, `PasswordAuthentication yes`; `fail2ban` и ключи работают. Отключать парольный root-вход только после проверки рабочих ключей владельца.
3. **Тестовый школьный аккаунт** `test@test.ru` с известным паролем реально входит на проде (school_id 483, «МБОУ Тестовая школа»). Он ограничен своей школой и не даёт админ-доступ; если не нужен для приёмки - отключить/сменить пароль.
4. **Зависимости:** `npm audit --omit=dev` - 20 advisories (2 critical, 15 high, 3 moderate). Критический proxy-addr не применим (trust proxy=1), mysql2 SQLi требует `NO_BACKSLASH_ESCAPES` (выключен), React Router RSC и unzipper streaming не используются (BrowserRouter, `xlsx.load` через JSZip). body-parser DoS смягчён `inflate:false`, но audit будет видеть уязвимую версию до обновления.
5. **CSP не задан.** Рекомендация: вынести inline-скрипт темы публичной страницы во внешний файл, затем ввести CSP в report-only, проверить и включить.
6. **Перечисление email:** при валидной капче несуществующий email даёт 404, существующий - 200. Это отмечено как намеренное в разделе 22 `FEATURES.md`; при желании можно заменить на единый ответ.

### Не проверено

- Полный ручной pentest, fuzzing, все 484+ школьных и методистских сценария: проверены только ключевые access-control маршруты и выборочные запросы.
- Сторонние подрядчики, Beget DNS и рабочая станция владельца.
- Секреты проверены на длину/повтор и наличие в git, без вывода значений.

Логи: `reports/tallam-security-audit-2027-01-01/report/logs/`. Nginx diff и копии конфига: `reports/tallam-security-audit-2027-01-01/report/nginx/`.
