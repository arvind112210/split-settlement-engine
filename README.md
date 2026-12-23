# Split Settlement Engine

Full-stack expense-splitting and debt-simplification app built with TypeScript, Express, MySQL, and React.

## Features
- JWT authentication (`bcryptjs` password hashing)
- Group & member management
- Atomic expense creation using MySQL transactions (`expenses` + `expense_splits`)
- Integer paise (`BIGINT`) ledger arithmetic to avoid floating-point rounding bugs
- Greedy debt-simplification engine minimizing settlement transfers
- Minimal React + Vite UI for end-to-end testing

## Tech Stack
- **Backend:** Node.js, Express, TypeScript, Zod, `mysql2/promise`, JWT
- **Database:** MySQL 8
- **Frontend:** React, TypeScript, Vite

## Setup & Run
1. Create the `split_settlement` database and apply `backend/schema.sql`.
2. Copy `backend/.env.example` to `backend/.env` and fill DB/JWT values.
3. Start backend:
   ```powershell
   cd backend
   npm run dev
