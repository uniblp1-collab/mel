# 45REP — журнал тренировок

React / TypeScript / Vite / Dexie / PWA. Offline-first; исходные маршруты и локальная база mel-db сохранены.

## Запуск
`npm ci`, `npm run dev`. Для сборки `npm run build`.

## Google Drive
Создайте OAuth Client ID типа Web application в Google Cloud, включите Drive API, добавьте origin сайта GitHub Pages (https://uniblp1-collab.github.io) в Authorized JavaScript origins, настройте consent screen и test users. Передайте VITE_GOOGLE_CLIENT_ID на этапе сборки. Клиент использует Google Identity Services и scope drive.file. Файл 45rep-backup.json создаётся в личном Drive пользователя после авторизации. Токены старого Яндекс.Диска не используются. Токен Google короткоживущий: повторное подключение при истечении. Фото не копируются. Существующую базу другого origin перенесите экспортом JSON и импортом. Настройки и лестница уровней сохраняются, при слиянии существующие локальные значения имеют приоритет.

## GitHub Pages
Существующий workflow публикует dist по текущему адресу. Добавьте VITE_GOOGLE_CLIENT_ID в secrets репозитория. Не храните OAuth client secret в клиентском коде.
