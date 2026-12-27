# SubHub — маркетплейс подписок

Исходный код приложения находится в [subhub-source.zip](./subhub-source.zip). Распакуйте архив для локального запуска. Для просмотра макета откройте `index.html`.

Next.js 16, React, TypeScript, Tailwind CSS 4, Supabase (PostgreSQL, Auth, Realtime, Storage). Нужен Node.js 20.9+.

## Запуск
1. Создайте проект на supabase.com.
2. SQL Editor → выполните `supabase/migrations/0001_init.sql` целиком (один раз, на пустом проекте).
3. Authentication → Sign In / Providers → Email: включите подтверждение email.
4. Authentication → URL Configuration: Site URL `http://localhost:3000`, Redirect URLs `http://localhost:3000/**`.
5. `cp .env.example .env.local`, заполните ключи из настроек API проекта.
6. `npm install && npm run dev` → http://localhost:3000

Администратор: зарегистрируйтесь, затем в SQL Editor выполните
`update profiles set is_admin = true where username = 'ваш_ник';`

Демо-объявления (только тестовый режим): `node --env-file=.env.local scripts/seed-demo.mjs`

## Как устроены деньги
- Все суммы в копейках. Баланс меняют только функции в базе; каждая операция пишется в `transactions`.
- Покупка резервирует деньги. Продавец получает сумму минус комиссия (7%, `platform_settings.fee_percent`) после подтверждения или автоматически через 3 дня после передачи доступа.
- Повторные клики и повторные уведомления платёжной системы не списывают и не начисляют дважды.
- Вывести можно только доход от продаж. Выплату администратор делает вручную и отмечает в админ-панели.
- Автоподтверждение: `GET /api/cron` с заголовком `Authorization: Bearer $CRON_SECRET` раз в сутки (на Vercel настроено в `vercel.json`).

## Таблицы
users из ТЗ — это `auth.users` (пароли, email) + `profiles` (публичный профиль) + `wallets` (приватный баланс).
Остальные: categories, products, orders, order_deliveries, transactions, payments, withdrawals, chats, messages, reviews, favorites, notifications, complaints.

## Проверки
- `npm run typecheck`, `npm run build`
- `PGURL=postgres://... sh supabase/tests/run.sh` — сценарии прав доступа и денег на **пустой одноразовой** базе PostgreSQL (не на проекте Supabase).

## Перед запуском с реальными деньгами
- ЮKassa: `PAYMENTS_MODE=yookassa`, ключи магазина, в кабинете укажите webhook `https://ваш-домен/api/webhooks/yookassa` (событие payment.succeeded). Начните с тестового магазина. Возвраты идут на внутренний баланс; возврат на карту не реализован, чеки (54-ФЗ) не формируются.
- Если тестировали в режиме `test`, начните с чистой базы: тестовые деньги не должны попасть в боевой баланс.
- Подключите свой SMTP в Supabase (встроенная почта сильно ограничена) и защиту от ботов (CAPTCHA).
- Юридическое: хранение денег пользователей и выплаты могут требовать лицензии или партнёрской схемы «безопасной сделки» у провайдера. Многие сервисы запрещают перепродажу доступа — проверьте их правила. Нужны оферта и политика конфиденциальности.

## Демо для портфолио

В `index.html` находится самостоятельный интерактивный макет каталога с вымышленными данными. Он работает на GitHub Pages без Supabase. Поиск, категории, сортировка, избранное и просмотр карточек доступны в макете. Полное приложение запускается по инструкции выше и требует Supabase.

Для публикации макета в GitHub Pages выберите Settings → Pages → Deploy from a branch, ветку `main` и папку `/ (root)`.
