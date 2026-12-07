# Подключение аккаунтов и PRO в «Черте»

Мобильная сборка работает без облака и не требует регистрации. Для включения аккаунтов, синхронизации и кодов PRO нужен бесплатный проект Supabase.

## 1. Создать проект
1. Создай проект на https://supabase.com/dashboard.
2. Открой Project Settings → API.
3. Скопируй Project URL и ключ anon/public. Не используй service_role в приложении.

## 2. Создать таблицы и RPC
1. В Supabase открой SQL Editor → New query.
2. Вставь целиком файл supabase/migrations/202612070001_cherta_accounts_pro.sql.
3. Нажми Run.

## 3. Настроить GitHub Actions
В репозитории открой Settings → Secrets and variables → Actions → New repository secret и добавь:
- VITE_SUPABASE_URL — Project URL.
- VITE_SUPABASE_ANON_KEY — anon/public key.

После добавления секретов запусти workflow Build Cherta APK вручную или отправь новый коммит. Без этих переменных APK продолжит работать в локальном режиме, а блок аккаунта покажет, что облако не настроено.

## 4. Настроить подтверждение почты для Android

1. Открой Supabase → Authentication → URL Configuration.
2. В поле **Additional Redirect URLs** добавь точный адрес:
   `app.cherta.habits://auth/callback`
3. Сохрани настройки. Для регистрации приложение передаёт этот адрес явно, поэтому менять Site URL на localhost или выдуманный сайт не нужно.
4. После установки новой APK открой в приложении вкладку «Регистрация» и нажми «Отправить письмо повторно». Используй только самое последнее письмо.
5. Нажатие на ссылку должно открыть приложение «Черта» и подтвердить аккаунт.

Android APK регистрирует собственную ссылку через deep link. Старые письма, созданные до настройки redirect URL, могут вести на старый адрес и не подходят для проверки.

## 5. Создавать PRO-коды

Выполни SQL в Supabase SQL Editor. Для бессрочного кода оставь `duration_days` равным `NULL`:

    insert into public.pro_codes(code_hash, duration_days)
    values (encode(extensions.digest(upper(trim('CHERTA-ABCD-EFGH')), 'sha256'), 'hex'), null);

Для временного кода укажи срок в днях, например 30:

    insert into public.pro_codes(code_hash, duration_days)
    values (encode(extensions.digest(upper(trim('CHERTA-ABCD-EFGH')), 'sha256'), 'hex'), 30);

Код активируется один раз. Срок начинает отсчитываться при активации. В базе хранится только SHA-256-хеш. Просроченный PRO автоматически перестаёт считаться активным; повторно активировать использованный код нельзя. Старые записи с `expires_at = NULL` остаются бессрочными.

Перед использованием временных лицензий выполни также миграцию `supabase/migrations/202612070002_temporary_pro_licenses.sql`.

Важно: не публикуй SQL с реальными кодами, не добавляй коды в APK или GitHub и не передавай service_role key. Настройки подтверждения почты и SMTP можно менять в Supabase → Authentication → URL Configuration / Providers.
