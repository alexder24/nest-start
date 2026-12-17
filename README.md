# nest-start

REST API для регистрации, аутентификации и работы с профилями пользователей.

## Требования

- Node.js и npm
- NestJS
- TypeORM
- PostgreSQL
- Docker и Docker Compose

## Запуск с нуля

### 1. Зависимости

```bash
npm ci
```

### 2. Переменные окружения

Скопируйте пример конфига:

```bash
cp .env.example .env
```

В PowerShell:

```powershell
Copy-Item .env.example .env
```

После этого откройте `.env` и задайте `JWT_ACCESS_SECRET` и `JWT_REFRESH_SECRET`. В `.env.example` они оставлены пустыми. Приложение проверяет переменные через Zod при старте, поэтому оба секрета должны быть разными строками длиной не меньше 32 символов.

Переменные в `.env`:

- `PORT` - порт HTTP-сервера (по умолчанию `3000`)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` - параметры подключения к PostgreSQL (они же используются в `compose.yaml`)
- `DB_STATEMENT_TIMEOUT_MS` - лимит времени выполнения SQL-запроса в миллисекундах, положительное целое число (в примере `2000`)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` - секреты для подписи access- и refresh-токенов (минимум 32 символа, должны отличаться)
- `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_SECONDS` - время жизни токенов в секундах (`900` и `2592000` в примере)

### 3. PostgreSQL в Docker Compose

Поднимите контейнер с базой и дождитесь готовности:

```bash
docker compose up -d postgres
docker compose exec postgres pg_isready -h 127.0.0.1 -U user -d nest_start
```

Команда `pg_isready` должна вернуть `accepting connections`. Если в `.env` вы поменяли `DB_USER` или `DB_NAME`, укажите их вместо `user` и `nest_start`.

### 4. Сборка и миграции

Соберите проект и примените миграции на базу из `.env` одной командой:

```bash
npm run migration:run
```

### 5. Запуск приложения

```bash
# обычный запуск
npm run start

# режим разработки с перезапуском при изменениях
npm run start:dev

# запуск собранного кода из dist/
npm run start:prod
```

## Документация API и маршруты

После запуска Swagger UI доступен по адресу `http://localhost:3000/api` (или на порту, указанном в `PORT`), схема OpenAPI JSON - на `/api-json`.

Основные маршруты:

- `POST /auth/register` - регистрация и выдача пары токенов
- `POST /auth/login` - вход по логину и паролю
- `POST /auth/refresh` - обновление пары токенов (старый refresh отзывается)
- `POST /auth/logout` - выход из аккаунта (отзыв refresh)
- `GET /users/me` - получение своего профиля
- `GET /users` - список пользователей с пагинацией и поиском по логину
- `PATCH /users/me` - обновление своего профиля
- `PATCH /users/me/password` - смена пароля
- `DELETE /users/me` - мягкое удаление своего профиля

## Тесты и проверки

E2E-тесты работают с отдельной тестовой базой данных из `.env.test` (при `NODE_ENV=test`), требуют заранее применённых миграций и перед каждым тестом очищают таблицу `users`.

Подготовка тестовой БД:

```bash
cp .env.test.example .env.test
# задайте JWT_ACCESS_SECRET и JWT_REFRESH_SECRET в .env.test
docker compose exec postgres psql -U user -d postgres -c "CREATE DATABASE nest_start_test;"
npm run migration:run:test
```

```bash
# unit-тесты
npm run test

# e2e-тесты
npm run test:e2e

# покрытие
npm run test:cov

# линтер
npm run lint
```
