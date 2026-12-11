# FashionOrder

**FashionOrder** is a garment-order management workspace for independent dressmakers and tailors. It helps users organise customer profiles, garment orders, multi-garment customer requests, measurements and production progress through private, authenticated workspaces.

## Project Overview

FashionOrder provides a central place to manage the information associated with custom garment orders.

The MVP follows this workflow:

**Authentication → Customers → Garment Orders / Customer Requests → Production → Completion**

The application supports both individual garment orders and customer requests containing multiple independent garment orders.

## Core Features

### 1. Authentication and Data Security

FashionOrder provides private user workspaces through:

- User registration, sign-in and sign-out.
- Password hashing with `bcryptjs`.
- JWT authentication using HttpOnly session cookies.
- CSRF protection.
- Rate limiting on registration and login endpoints.
- Protected backend routes.
- Server-enforced ownership checks across customer, measurement, order and customer-request records.

Each user can access only records associated with their account.

Existing records have also been addressed through the ownership migration process to align the database with the current ownership structure.

### 2. Dashboard

The dashboard provides an overview of:

- Active garment orders.
- Total customers.
- Completed orders.
- Orders across the four production stages.

### 3. Customer Management

Users can:

- Create, view, edit and manage customer profiles.
- Search customers by name, phone number or email.
- Store customer contact details and notes.
- Record standard body measurements.
- Add custom measurements.
- Select measurement units independently (`inches` or `cm`).
- Maintain measurement notes.

Customer records linked to existing orders or requests are protected against deletion where necessary to preserve data relationships.

### 4. Standalone Garment Orders

Users can create and manage individual garment orders.

Each standalone order receives a unique reference number in the format:

`FO-XXXX`

An order can contain:

- Customer information.
- Garment title and specifications.
- Fabric details.
- Order date.
- Fitting date.
- Expected delivery date.
- Design reference links and notes.
- An order-specific measurement snapshot.
- Production status.
- Specification-change history.

Measurement snapshots preserve the measurements associated with an order independently of later changes to the customer's general measurement profile.

Specification changes are recorded in an append-only history.

### 5. Multi-Garment Customer Requests

FashionOrder supports customer requests containing multiple garment orders.

Each request receives a unique reference number in the format:

`REQ-XXXX`

A customer request acts as a parent record that groups related garment orders.

Each garment remains an independent order with its own:

- Recipient.
- Measurement snapshot.
- Garment specifications.
- Fabric details.
- Order, fitting and delivery dates.
- Production status.
- Specification-change history.

Recipients can be existing customer profiles or individuals entered directly for that garment without creating a separate customer profile.

This structure allows a dressmaker or tailor to manage several garments under one customer request without treating them as a single garment order.

### 6. Production Tracking

Each garment order follows one of four manually managed production statuses:

1. Preparing
2. In Progress
3. Fitting / Adjustments
4. Completed

Production status is updated by the user as work progresses.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React |
| Build tool | Vite |
| Styling | Tailwind CSS |
| Routing | React Router |
| Icons | Lucide React |
| Backend | Node.js and Express |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JSON Web Tokens and bcryptjs |
| Security | HttpOnly cookies, CSRF protection and rate limiting |
| Version control | Git and GitHub |
| Frontend hosting | Vercel |
| Backend hosting | Render |

## Project Structure

The project is organised into two main applications:

```text
FashionOrder/
│
├── client/
│   ├── src/
│   ├── tests/
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── tests/
│   ├── package.json
│   └── server.js
│
├── README.md
└── SCOPE-FROZEN.md
```

The frontend handles the user interface and communicates with the backend through API requests. The backend manages authentication, validation, application logic, data access and ownership enforcement. MongoDB stores the application's records.

## Local Installation and Setup

### Prerequisites

- Node.js LTS.
- npm.
- A MongoDB connection for persistent local development, or the temporary database option described below.

### 1. Install Dependencies

Open a terminal in the project root.

Install the backend dependencies:

```bash
cd server
npm install
```

Install the frontend dependencies:

```bash
cd ../client
npm install
```

### 2. Start the Backend

FashionOrder supports two local backend options.

**Option A: Temporary local database**

From the `server` directory, run:

```bash
node dev-memory.js
```

This starts the application with an isolated temporary MongoDB database. It binds to `127.0.0.1` and clears its temporary data when the process shuts down.

This option is useful for local testing without connecting to a persistent database.

**Option B: Persistent MongoDB database**

Create a local environment file:

```text
server/.env
```

Use `server/.env.example` as the template and configure the required environment variables.

Then run:

```bash
npm run dev
```

### 3. Start the Frontend

Open another terminal and navigate to the `client` directory.

Run:

```bash
npm run dev
```

Vite runs the frontend on:

```text
http://localhost:5173/
```

The Vite configuration proxies `/api` requests to the backend at:

```text
http://localhost:5000
```

Open the frontend in your browser. Unauthenticated visitors are directed to the login page. New users can register through the registration page.

## Environment Variables

The backend uses the following environment variables:

| Variable | Purpose |
|---|---|
| `PORT` | Backend port; defaults to `5000`. |
| `NODE_ENV` | Application environment. |
| `MONGODB_URI` | MongoDB connection string for persistent database use. |
| `JWT_SECRET` | Secret used to sign authentication tokens. |
| `JWT_EXPIRES_IN` | Token expiration period; defaults to `7d`. |
| `CLIENT_ORIGIN` | Allowed frontend origins for CORS and CSRF protection. |
| `COOKIE_SAME_SITE` | Cookie SameSite configuration. |

`JWT_SECRET` is required in production. Development and test environments can use an ephemeral per-process secret when one is not configured.

For separate frontend and backend domains, cookie configuration must support secure cross-site requests over HTTPS.

**Security note:** Never commit `.env` files, database credentials, JWT secrets or other private configuration values to GitHub.

## Testing and Verification

FashionOrder includes backend and frontend tests covering its main functionality and security requirements.

### Backend Tests

The backend test suite includes:

**Authentication and security**
- Authentication models and security configuration.
- Registration and login security.
- Customer ownership enforcement.
- Order ownership enforcement.
- Customer-request ownership enforcement.
- Cross-user data isolation.
- Temporary database verification.

**Core functionality and regression**
- Customer management.
- Custom measurements.
- Garment-order creation and editing.
- Order integrity.
- Multi-garment customer requests.
- API validation and error handling.
- End-to-end workflow verification.

### Frontend Tests

The frontend test files are located in:

```text
client/tests/
```

They cover frontend functionality, status handling and related application workflows.

### Production Build

The frontend production build can be checked using:

```bash
npm run build
```

Run this command from the `client` directory.

### Test Environment

The project includes a temporary MongoDB setup for isolated local testing. This allows tests to run without using the live application database.

The temporary database runner is separate from normal production startup.

Refer to the individual test files and package scripts for the available test commands.

## Database Structure and Data Ownership

FashionOrder uses MongoDB and Mongoose to manage its main application records.

The main data entities include:

- **User:** Stores account and authentication information.
- **Customer:** Stores customer contact details, measurements and notes.
- **Order:** Stores an individual garment order.
- **OrderGroup:** Groups related garment orders under a single customer request.

Customer, order and request records are associated with their respective user accounts through ownership fields.

The backend derives ownership from the authenticated session rather than trusting ownership information supplied by the frontend.

### Legacy Data and Migration

The current database structure requires ownership information on customer, order and customer-request records.

Existing records have been addressed through the ownership migration process.

For future migrations or changes involving older database records:

- Back up the database before making structural changes.
- Verify record relationships before migration.
- Ensure ownership is assigned to the correct account.
- Test access isolation after migration.

The preliminary `server/scripts/migrateLegacyOrders.js` script should not be treated as a general ownership-assignment migration tool.

## Current MVP Scope

FashionOrder focuses on the essential workflow of managing customers, garment orders and production progress.

The following features are outside the current MVP:

- AI-assisted functionality.
- Hour-based production planning and capacity calculations.
- Working schedules.
- Financial management and integrated payment processing.
- Inventory management.
- Payroll and team management.
- Password recovery and email verification.
- Staff roles.
- Customer portals.
- Messaging integrations.
- Automated reminders and notifications.
- Calendar functionality.
- Pattern drafting.
- Automated fabric-cutting and pattern-layout optimisation.

These areas may be considered in future development if supported by further research and user needs.

## Known Limitations

The current MVP does not provide automated production scheduling, financial management, inventory tracking or customer-facing portals.

Production statuses are updated manually. AI-assisted features are not part of the current application.

The platform is designed as a web application and does not currently include a dedicated native mobile application.

## Future Development Opportunities

Potential future improvements include:

- Further refinement of customer and order management.
- Improved search and information retrieval.
- Additional workflow enhancements.
- More advanced production support.
- Optional financial and inventory-management capabilities, subject to user validation.

### Future AI Opportunities

AI is a potential future direction, not an implemented feature.

Areas worth exploring include:

- Voice-to-order information capture.
- Measurement assistance.
- Natural-language retrieval of customer and order information.
- Design-reference organisation.
- Production support.
- AI-assisted fabric cutting and layout optimisation.

Fabric-cutting optimisation is a particularly interesting opportunity for future research. A possible system could analyse fabric dimensions and digital garment pattern pieces to suggest efficient cutting arrangements while accounting for relevant cutting requirements.

Any such recommendations would remain subject to the dressmaker's review and approval.

## Project Links

- **GitHub Repository:** [Insert repository URL]
- **Live Application:** [Insert deployed frontend URL]
- **Backend API:** [Insert deployed backend URL]

## Conclusion

FashionOrder provides independent dressmakers and tailors with a focused digital workspace for managing customer information, garment orders, multi-garment requests and production progress.

The MVP prioritises practical order management, secure user workspaces and the organisation of information needed throughout the custom garment-making process.