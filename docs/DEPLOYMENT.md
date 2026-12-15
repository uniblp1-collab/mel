# GitHub Pages
Node 22. Использовать npm ci, node scripts/gen-icons.mjs, npm run lint, npm run build, затем тесты production preview. Workflow deploy-pages.yml запускается из claude/workout-tracker-app-or6hbv или main. Сверить SHA запуска, dist/index.html и JS из HTTPS /mel/ в свежем профиле. Проверить обновление установленной PWA отдельно.
При регрессии остановить публикации, подготовить git revert проблемных коммитов на отдельной ветке, повторить проверки и опубликовать через Actions. Не очищать IndexedDB или хранилища сайта. Откат статических файлов не восстанавливает данные.
