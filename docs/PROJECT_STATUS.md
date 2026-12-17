# Приёмка 15.12.2026
База be964e1 в claude/workout-tracker-app-or6hbv. Actions 49527851736 success, Pages отдаёт index-Gnz9VOd2.js. Предыдущий сбой lint ca285cc относится к старой сборке. Сверены README, PRODUCT, ARCHITECTURE, ROADMAP из архива Drive, оба отчёта 15 декабря и последующий журнал. Актуальные результаты в qa/TEST_RESULTS.md. Список модулей в PRODUCT.md.

## Предыдущая сборка
[Сборка 3280577](https://github.com/uniblp1-collab/mel/commit/3280577da801c2a0c40c8ade23b2e9c84558807b) · [Actions 49582861450](https://github.com/uniblp1-collab/mel/actions/runs/49582861450) · [45REP](https://uniblp1-collab.github.io/mel/)

Обе задачи build и deploy завершились успешно. На Pages проверены revision.txt и index-DM5etMp0.js. Восстановление на локальном адаптере прошло. Основной остаточный риск — работа на реальном iPhone при выгрузке приложения и конфликт изменений с другого устройства.

[Инструкция](user-guide.md) · [Результаты](qa/TEST_RESULTS.md) · [Реестр](qa/BUG_REGISTER.md) · [Открытые задачи](BACKLOG.md) · [Откат](DEPLOYMENT.md)

## Публикация 2.1, 15.12.2026
[Версия 643aa37](https://github.com/uniblp1-collab/mel/commit/643aa37f9962b9cfb6a9520023ea5d2ad5dfff60) и [Actions 49589004983](https://github.com/uniblp1-collab/mel/actions/runs/49589004983). Проверки 32/32. Worker 45rep-backup обновлён на прежней D1. Изолированная проверка восстановления на облачной D1 прошла, стенд удалён. Следующий шаг — [проверка iPhone](qa/IPHONE.md).

## Публикация 2.1 · 16.12.2026
[Версия 0c7432b](https://github.com/uniblp1-collab/mel/commit/0c7432b6a66e43d92448ae2e3f1716c998e038a4) · [Actions 49724871570](https://github.com/uniblp1-collab/mel/actions/runs/49724871570) · [Аналитика](https://uniblp1-collab.github.io/mel/#/stats)

Календарь с деталями дня и сравнением прошлогодних попыток опубликован и проверен на Pages. 33/33 локально и в Actions. Схема mel-db и API без изменений относительно 643aa37. Осталась проверка на реальном iPhone по [чек-листу](qa/IPHONE.md), включая пункт 04а.

## Первый этап 2.2 · 16.12.2026
[Версия 0dfbc27](https://github.com/uniblp1-collab/mel/commit/0dfbc274905ebbe043c628cd61fe3bea840cf953) · [Actions 49728223718](https://github.com/uniblp1-collab/mel/actions/runs/49728223718) · [Бенчмарки](https://uniblp1-collab.github.io/mel/#/benchmarks)

Первый этап 2.2 опубликован. Сводка и паспорт WOD, сравнение по годам, история, фильтры, подсказка и повтор. Исправлен расчёт рекордов затронутых групп. Схема mel-db, адрес приложения и резервирование сохранены. 36/36 локально и в Actions. Остаются [проверка iPhone](qa/IPHONE.md), выбор двух произвольных лет и карточка годовщины на главной. Далее — многоблочные тренировки по [плану](ROADMAP.md).

## Завершение 2.2 и первый этап 2.3 · 16.12.2026
[Версия f23b766](https://github.com/uniblp1-collab/mel/commit/f23b766) завершила 2.2. Карточка годовщины и произвольная пара лет проверены на Pages. [Actions 49729788130](https://github.com/uniblp1-collab/mel/actions/runs/49729788130) прошёл 37/37.

[Версия 68b2500](https://github.com/uniblp1-collab/mel/commit/68b2500) · [Actions 49730426869](https://github.com/uniblp1-collab/mel/actions/runs/49730426869) · [45REP](https://uniblp1-collab.github.io/mel/)

В первом этапе 2.3 опубликованы блоки с единым посещением и силовые подходы. 38/38 локально и в Actions. Остаются [проверка iPhone](qa/IPHONE.md), шаблоны, повтор целой тренировки, порядок блоков и таймер отдыха.

## Публикация 2.3 · Шаблоны и повтор · 16.12.2026
[Версия 5e999ca](https://github.com/uniblp1-collab/mel/commit/5e999ca) · [Actions 49731963446](https://github.com/uniblp1-collab/mel/actions/runs/49731963446) · [Шаблоны](https://uniblp1-collab.github.io/mel/#/templates)

Опубликованы именованные шаблоны, повтор целой тренировки, смена порядка блоков в плане и перед сохранением. 40/40 локально и в Actions, обе проверки шаблонов повторены на Pages. Дальше — [iPhone, пункты 17 и 18](qa/IPHONE.md), таймер отдыха и быстрое копирование подходов.

## Текущая публикация 2.3 · Пресеты таймера · 16.12.2026
[Версия 3895f81](https://github.com/uniblp1-collab/mel/commit/3895f81) · [Actions 49778077843](https://github.com/uniblp1-collab/mel/actions/runs/49778077843) · [Таймер](https://uniblp1-collab.github.io/mel/#/timer)

Пресеты разделены по режимам с сохранением формата хранения. 42/42 локально и в Actions, проверены оба сценария на Pages. Для реального iPhone добавлен пункт 19.

## 2.3 · Журнал завершён
[e7677c8](https://github.com/uniblp1-collab/mel/commit/e7677c8) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49780003856). Опубликованы отдых и отметки, сводка, прошлые подходы и порядок блоков. Ручная приёмка iPhone остаётся.

## Текущая публикация · начало 2.4
[3a6b38c](https://github.com/uniblp1-collab/mel/commit/3a6b38c) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49781101329) · [Силовой прогресс](https://uniblp1-collab.github.io/mel/#/strength)

Опубликованы графики, тоннаж и проценты. Исправлен поиск новых занятий по имени шаблона. 44/44 локально и в CI, 5/5 на Pages. Далее — iPhone 20–22, EMOM-45, уведомление о рекорде, калькулятор блинов и цели. Схема Dexie и адрес PWA прежние.

## 2.4 завершена
[f17fdec](https://github.com/uniblp1-collab/mel/commit/f17fdec) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49784232490). Калькулятор, цели, рекорды, исправление EMOM. На Pages проверены 5 сценариев. iPhone 23–25 открыт.

## Публикация · начало 2.5
[68efb61](https://github.com/uniblp1-collab/mel/commit/68efb61) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49785172723) · [Бенчмарки](https://uniblp1-collab.github.io/mel/#/benchmarks)

Из WOD можно открыть таймер и перенести результат в журнал с привязкой к комплексу. 51/51 локально, CI успешен, 8/8 на сайте. Проверить iPhone по [пунктам 23–26](qa/IPHONE.md). Далее — конструктор интервалов и пауз с подтверждением результатов. Схема Dexie и путь PWA прежние.

## 2.5 · Последовательности
[9f0c210](https://github.com/uniblp1-collab/mel/commit/9f0c210) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49789126411). Конструктор, автоматическая смена этапов, общие итоги с подтверждением блоков. 54/54 локально, три сценария на Pages. Пункты 27–28 на реальном iPhone открыты.

## Начало 2.6, проверено 17.12.2026
[9c26cc0](https://github.com/uniblp1-collab/mel/commit/9c26cc0) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49790082350) · [Профиль атлета](https://uniblp1-collab.github.io/mel/#/athlete)

Конструктор 2.5 и годовой обзор профиля 2.6 опубликованы. WOD-01 закрыт после повторной проверки переноса из таймера. Локально 56/56, на сайте 6/6. На физическом iPhone открыты [пункты 27–30](qa/IPHONE.md). Последующие изменения описаны ниже.

## 2.6 · Профиль атлета
[Сборка a0ef6a4](https://github.com/uniblp1-collab/mel/commit/a0ef6a4) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49988663054). Завершена реализация карты прогресса, навыков, восстановления и стоимости. Настройки дополнены необязательными полями athleteSkills и checkIns. Схема mel-db, путь PWA, фотографии и правила зачёта не менялись.

## Начало 2.7, проверено 17.12.2026
[90a2fa7](https://github.com/uniblp1-collab/mel/commit/90a2fa7) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49989193665) · [Подбор WOD](https://uniblp1-collab.github.io/mel/#/benchmarks?library=1)

Локально 59/59, на сайте 4/4. Проверки iPhone по [пунктам 31–34](qa/IPHONE.md) остаются открытыми. На первом этапе подбор использовал описания комплексов.

## 2.7 · Библиотека и генератор
[0dc8acd](https://github.com/uniblp1-collab/mel/commit/0dc8acd) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49994891543) · [Тренировка на сегодня](https://uniblp1-collab.github.io/mel/#/generator)

Опубликованы структурированная библиотека, генератор, адаптация встроенных WOD и фильтр рекордов за 90+ дней. Локально 63/63, Pages 7/7. Генератор предлагает один комплекс. Варианты переносятся в журнал отдельно от оригинала, без автоматического зачёта и без назначения веса.

## Начало 2.8, проверено 17.12.2026
[0e2f3f6](https://github.com/uniblp1-collab/mel/commit/0e2f3f6) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/49995288945) · [Настройки](https://uniblp1-collab.github.io/mel/#/settings)

Состав, размер и скачивание JSON без восстановления. Исправлен пропуск автокопии профиля с одним навыком. Схема базы, инфраструктура и путь PWA прежние. 65/65 локально, 10/10 на Pages с изолированным адаптером. Открыты [пункты 35–38 на iPhone](qa/IPHONE.md).

## Текущая публикация · 2.8, проверено 17.12.2026
[ba460a4](https://github.com/uniblp1-collab/mel/commit/ba460a4) · [Actions](https://github.com/uniblp1-collab/mel/actions/runs/50003252130) · [Мастер](https://uniblp1-collab.github.io/mel/#/restore)

Первый запуск и восстановление, сравнение снимков и защита версий опубликованы. На обоих телефонах обновите приложение перед записью. Предыдущий клиент может получить HTTP 409. Данные не объединяются автоматически. Локально 69/69, Pages 13/13 на тестовых данных. Рабочий Worker проверен без обращения к копиям. Открыты [проверки iPhone](qa/IPHONE.md) и GEN-01 из [списка задач](BACKLOG.md). [Расчёт R2](PHOTO_COST.md) не предполагает подключения сервиса.
