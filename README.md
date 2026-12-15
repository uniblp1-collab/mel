# 45REP — журнал тренировок
Offline-first PWA, React/TypeScript, IndexedDB/Dexie. GitHub Pages: https://uniblp1-collab.github.io/mel/
## Резервирование
Cloudflare Worker + D1. Настройки → Резервирование → Создать облачное хранилище. Сохраните случайный 256-битный ключ вне приложения. На новом устройстве подключите ключ и восстановите выбранную версию вручную. Автоматические копии при изменениях и появлении сети, пока приложение работает. До 30 последних версий, 750 КБ на копию; фотографии не входят. Это резервирование, не двусторонняя синхронизация. Ключ не хранится в GitHub; данные локальной базы не удаляются при отключении.
## Разработка
Node 22. Выполните `npm ci`, затем `npm run dev`. Для проверки сборки выполните `node scripts/gen-icons.mjs`, `npm run lint`, `npm run build`, `npx playwright install chromium` и `npm run test:e2e`. Если уже установлен Chrome, можно задать PW_CHANNEL=chrome вместо загрузки Chromium.
[Статус](docs/PROJECT_STATUS.md) · [Продукт](docs/PRODUCT.md) · [Архитектура](docs/ARCHITECTURE.md) · [Публикация](docs/DEPLOYMENT.md) · [QA](docs/qa/TEST_RESULTS.md)
