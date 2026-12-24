# Split Settlement Engine

A full-stack group expense and debt-settlement service built with TypeScript, Node.js, Express, MySQL 8.0, and React (Vite). It enforces ACID ledger writes, integer paise accounting, group-level authorization, and greedy debt simplification to reduce settlement transfers.

## Key Features

- **JWT Authentication & Group Authorization:** Protects all group endpoints with JWT verification (`requireAuth`) and enforces group membership checks (`isGroupMember`, returning `403 Forbidden` for non-members) to prevent cross-group access.
- **ACID Ledger Transactions:** Wraps multi-table group creation and expense + split writes inside MySQL transactions (`BEGIN` / `COMMIT` / `ROLLBACK`), validating that the payer and all split participants belong to the group before committing.
- **Integer Paise (`BIGINT`) Accounting:** Stores all monetary values in integer paise rather than floating-point types to prevent binary rounding drift and verify exact split sums (`sum(splits) === amountPaise`).
- **Greedy Debt Simplification:** Computes each member's net balance (`totalPaid - totalOwed`) and greedily matches debtors with creditors to reduce settlement transfers (bounding transfers to at most `N - 1` for `N` participants).
- **Input Validation & Global Error Handling:** Validates API payloads with Zod and routes unexpected errors through a centralized Express `errorHandler` middleware.
- **Interactive React + Vite Client:** Supports registration/login, group creation, member enrollment, equal-split expense logging (converted to integer paise), and live settlement inspection.

## Tech Stack

- **Backend:** TypeScript, Node.js, Express, MySQL 8.0 (`mysql2/promise`), Zod, JWT (`jsonwebtoken`), `bcryptjs`
- **Frontend:** React, TypeScript, Vite

## Project Structure

```text
split-settlement-engine/
├── backend/
│   └── src/
│       ├── config/         # MySQL connection pool
│       ├── middleware/     # JWT auth & global error handler
│       ├── routes/         # Auth & group/expense/settlement routes
│       ├── services/       # Greedy debt-simplification logic
│       └── server.ts       # Express app entry point
└── frontend/               # React + Vite web client
```

## API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Verifies server and MySQL connectivity (`SELECT 1`) |
| `POST` | `/api/auth/register` | Public | Registers a new user |
| `POST` | `/api/auth/login` | Public | Authenticates user and returns a JWT |
| `POST` | `/api/groups` | JWT | Creates a group and enrolls the creator in a transaction |
| `POST` | `/api/groups/:groupId/members` | JWT + Member | Adds a user to the group |
| `POST` | `/api/groups/:groupId/expenses` | JWT + Member | Records an expense and its splits atomically |
| `GET` | `/api/groups/:groupId/settlements` | JWT + Member | Returns net balances and simplified transfers |

## Local Setup

### 1. Backend (`http://localhost:4000`)

Configure `backend/.env` with your MySQL credentials, database name, and JWT secret, then run:

```bash
cd backend
npm install
npm run dev
```

To verify TypeScript compilation:

```bash
npm run build
```

### 2. Frontend (`http://localhost:5173`)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

## Design Notes

- **Greedy vs. Exact Minimization:** Finding the globally minimum number of settlement transfers across arbitrary balance graphs is NP-hard (reducible to Subset Sum). This service uses a greedy net-balance matching heuristic that runs efficiently and bounds the output to at most `N - 1` transfers.
- **Split Flexibility:** The backend API and MySQL schema accept arbitrary per-user integer paise splits (`splits: [{ userId, sharePaise }]`), while the current frontend UI generates equal splits for quick group entry.
