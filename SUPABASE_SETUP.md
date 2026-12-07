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

## 4. Создавать бессрочные коды
Для каждого покупателя придумай новый случайный код, например CHERTA-ABCD-EFGH. В SQL Editor выполни запрос, подставив свой код:

    insert into public.pro_codes(code_hash)
    values (encode(extensions.digest('CHERTA-ABCD-EFGH', 'sha256'), 'hex'));

Отправь покупателю исходный код. В базе хранится только его SHA-256-хеш. Код можно активировать один раз; после активации PRO навсегда привязан к аккаунту.

Важно: не публикуй SQL с реальными кодами, не добавляй коды в APK или GitHub и не передавай service_role key. Настройки подтверждения почты и SMTP можно менять в Supabase → Authentication → URL Configuration / Providers.
