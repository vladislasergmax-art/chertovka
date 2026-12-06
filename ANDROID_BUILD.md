# Android-сборка «Черта»

## Что уже подготовлено

- Отдельная мобильная точка входа (`mobile/`) без серверного рендеринга и без обязательного подключения к серверу.
- Отдельная Vite-сборка в `dist-mobile/`.
- Capacitor-конфигурация: приложение называется «Черта», Android ID — `app.cherta.habits`.
- Привычки, отметки и недавние стикеры остаются в Zustand persist + `localStorage`. В Android WebView это локальное хранилище приложения; данные не отправляются в облако этим кодом.

## Сборка Android-проекта

Требуются Node.js 20+, JDK 17 и Android SDK (через Android Studio).

```bash
npm install
npm run build:mobile
npx cap add android       # выполнить один раз
npx cap sync android
npx cap open android
```

В Android Studio выберите **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

После изменения веб-кода повторяйте:

```bash
npm run cap:sync
```

Затем снова соберите APK в Android Studio.

## Важное про данные

`localStorage` сохраняется между обычными запусками и обновлениями приложения с тем же Android application ID и подписью. При удалении приложения Android обычно удаляет и его локальные данные. Для переноса/резервного копирования данных стоит отдельно добавить экспорт и импорт JSON.
