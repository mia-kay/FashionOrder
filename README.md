# FashionOrder

FashionOrder is a lean workspace for independent dressmakers and tailors to organise customer profiles, garment orders, multi-garment customer requests, and production progress with private, authenticated workspaces.

## Frozen MVP workflow
Authentication → Customers → Garment Orders / Customer Requests → Production → Completion

## MVP sections
- **Authentication & Data Isolation:** Open registration, sign-in, and sign-out backed by `bcryptjs` password hashing, `HttpOnly` JWT session cookies (no browser token storage), rate-limited `/api/auth/register` and `/api/auth/login` endpoints, CSRF protection, and strict server-derived `owner` isolation across all customer, measurement, order, and multi-garment request records.
- **Dashboard:** Overview of active garments, customer count, completed orders, and the four production stages.
- **Customer Management:** Customer directory with search across name, phone, and email; dedicated customer profiles (`/customers/:id`); contact details; standard measurements; custom measurements with independently selectable units (`inches` / `cm`); customer and measurement notes; edit and deletion protection when linked to orders or requests.
- **Standalone Garment Orders:** Individual orders (`FO-XXXX`) linked to a customer profile, with garment type/title/specifications, fabric details, editable Order Date (`production.orderDate`), Fitting Date, Expected Delivery Date, design reference links/notes, an isolated measurement snapshot, manual status tracking, and append-only specification-change history.
- **Multi-Garment Customer Requests (`OrderGroup`):** Parent requests (`REQ-XXXX`) linked to an existing primary customer profile, grouping multiple independent child garment orders (`/requests/:id`). Each child garment retains its own recipient (either linked to an existing customer profile or entered directly without creating a profile), independent measurement snapshot, garment specs, fabric details, dates, production status, and specification-change history.
- **Production statuses:** `Preparing`, `In Progress`, `Fitting / Adjustments`, and `Completed` (manually controlled).

## Explicitly excluded from this MVP
AI, hour-based planning/capacity calculations, working schedules, financial management, inventory, payroll/team management, password recovery/email verification, staff roles, customer portals, messaging integrations, automated reminders/notifications, calendar, pattern drafting, and cutting optimisation.

## Technology
- **Frontend:** React, Vite, Tailwind CSS, React Router, Lucide React
- **Backend:** Node.js, Express, Mongoose, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`
- **Database:** MongoDB

## Run locally
1. Install Node.js (LTS recommended).
2. Install dependencies in `server` and `client` (`npm install` in both folders).
3. **Backend (`server`):**
   - **Option A — Isolated temporary local MongoDB (`fashionorder_test`):**
     Run `node dev-memory.js` inside `server/`. It runs strictly on `127.0.0.1` without external database credentials and clears data on shutdown.
   - **Option B — Persistent MongoDB:**
     Copy `server/.env.example` to `server/.env`, configure `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN`, then run `npm run dev` in `server/`.
4. **Frontend (`client`):**
   - Run `npm run dev` inside `client/` (configured in [client/vite.config.js](client/vite.config.js) on port `5173` with `/api` proxied to `http://localhost:5000`).
5. **Sign up / Sign in:**
   - Open `http://localhost:5173/` — unauthenticated visitors are redirected to `/login`. Create an account via `/register` (minimum 8-character password) to access your private workspace.

## Environment variables (`server/.env`)
See [server/.env.example](server/.env.example) for the complete template:
- `PORT`: Express listening port (default `5000`).
- `NODE_ENV`: `development`, `test`, or `production`.
- `MONGODB_URI`: MongoDB connection string (optional when using `dev-memory.js`).
- `JWT_SECRET`: Strong random secret (required in `production`; dev/test uses an ephemeral per-process secret if unset).
- `JWT_EXPIRES_IN`: JWT expiration window (default `7d`).
- `CLIENT_ORIGIN`: Comma-separated allowed frontend origins for CORS & CSRF protection (default includes `http://localhost:5173` in non-production).
- `COOKIE_SAME_SITE`: `lax` when frontend and `/api` share a site/proxy; `none` (requires HTTPS) if deployed on separate domains.

## Important migration warning
The schema structure requires `owner` on `Customer`, `Order`, and `OrderGroup`, and is not compatible with legacy unowned or embedded-customer order records without migration. Back up any live database first. The script at `server/scripts/migrateLegacyOrders.js` is a preliminary one-time legacy script and does not assign `owner` IDs.

## Verification
- **Backend auth, security & isolation tests (`server/tests/`):**
  - `stage2_auth_models.test.js`, `stage3_section1_server_security.test.js`, `stage3_section2_customer_ownership.test.js`, `stage3_section3_order_ownership.test.js`, `stage3_section4_ordergroup_ownership.test.js`, `stage3_section5_cross_user_isolation.test.js`, `verify_temporary_mongodb.test.js`.
- **Backend regression tests (`server/tests/`):**
  - `phase2_verification.test.js`, `phase4_customer_custom_measurements.test.js`, `phase5_order_crud_editing.test.js`, `stage4a_order_integrity.test.js`, `mvp_verification.test.js`, `stage4_multi_garment_orders.test.js`, `e2e_workflow_verification.test.js`.
- **Frontend tests & production build (`client/`):**
  - `client/tests/*.test.js` and `npm run build`.
