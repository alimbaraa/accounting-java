# Accounting App (Java / Spring Boot)

[![CI](https://github.com/alimbaraa/accounting-java/actions/workflows/ci.yml/badge.svg)](https://github.com/alimbaraa/accounting-java/actions/workflows/ci.yml)

A multi-user double-entry accounting web application built around the Georgian chart of accounts (206 accounts, English and Georgian names). This is a rebuild of an earlier Python/FastAPI version, focused on clean engineering: Flyway migrations, correct money handling, tests, and Docker.

![Dashboard with the year's profit, total assets, liabilities and equity, and income and expenses by month](docs/screenshots/dashboard.png)

## Status

Work in progress. Done so far:

- User registration and login with JWT (Spring Security OAuth2 resource server, HS256, BCrypt)
- PostgreSQL schema managed by Flyway (Hibernate only validates)
- Every new user gets their own copy of the 206-account chart, seeded in the same transaction as registration
- Accounts API: list the chart, create custom sub-accounts with generated codes (`1110 0001`), inherited type, sibling name check
- Journal entries (double-entry): post, list, view and reverse entries, with debits = credits, leaf-only posting and no edits or deletes
- Reports: trial balance, general ledger, income statement and balance sheet, with parent accounts rolled up by a recursive SQL query
- Global error handling with `ProblemDetail`, including field-level validation errors
- Unit tests (JUnit 5, Mockito) and integration tests against a real PostgreSQL (Testcontainers), run on every push by GitHub Actions
- React frontend: dashboard, chart of accounts, journal, entry form and all four reports, with account names in English or Georgian (see [Frontend](#frontend))

Planned: deployment (Docker), security hardening.

## Tech stack

- Java 21, Spring Boot 4, Spring Data JPA, Spring Security
- PostgreSQL 17 (Docker), Flyway
- Maven
- JUnit 5, Mockito, AssertJ, Testcontainers
- GitHub Actions (CI)
- React 19, TypeScript, Vite 8, React Router (no UI library, plain CSS)
- Vitest, React Testing Library

## Running locally

Prerequisites: JDK 21, Docker Desktop, Node.js 22.22 or newer (CI uses 26), Windows PowerShell.

### 1. Create the secrets (one time)

Secrets are read from environment variables and are never stored in the repo. In PowerShell:

```powershell
# Database password (48 hex characters)
$bytes = New-Object byte[] 24
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
setx DB_PASSWORD (-join ($bytes | ForEach-Object { $_.ToString("x2") }))

# JWT signing key (32 random bytes, Base64)
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
setx JWT_SECRET ([Convert]::ToBase64String($bytes))
```

Open a **new** terminal afterwards so the variables are visible.

### 2. Start the database

```powershell
docker compose up -d
```

### 3. Start the backend

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

The API runs on http://localhost:8080. Flyway creates the schema on first start.

### 4. Start the frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and register a user. The dev server forwards every `/api` request to the backend on port 8080, so the browser talks to a single origin and the backend needs no CORS settings.

## Running the tests

Docker Desktop must be running: the tests start their own throwaway PostgreSQL container, so they never touch your local data and need no secrets.

```powershell
cd backend
.\mvnw.cmd test
```

The frontend tests need neither the backend nor a browser: each test fakes the API it calls and renders the pages in jsdom.

```powershell
cd frontend
npm test
```

## API (so far)

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create a user (also seeds their chart of accounts) |
| POST | `/api/auth/login` | Returns a Bearer access token |
| GET | `/api/me` | Current user (requires a token) |
| GET | `/api/accounts` | The user's chart of accounts as a flat list (`parentId` builds the tree) |
| POST | `/api/accounts` | Create a custom sub-account: `{ "parentId", "nameEn", "nameKa" }` |
| POST | `/api/journal-entries` | Post a journal entry (see below) |
| GET | `/api/journal-entries?from=&to=` | The user's entries, newest first; both dates optional (`2026-12-19`) |
| GET | `/api/journal-entries/{id}` | One entry with its lines |
| POST | `/api/journal-entries/{id}/reverse` | Cancel an entry by posting its mirror image |
| GET | `/api/reports/trial-balance?asOf=&includeZero=` | Every account's debits, credits and balance on a date |
| GET | `/api/reports/general-ledger?accountId=&from=&to=` | One account's lines with opening, running and closing balance |
| GET | `/api/reports/income-statement?from=&to=&includeZero=` | Income, expenses and net profit for a period |
| GET | `/api/reports/balance-sheet?asOf=&includeZero=` | Assets, liabilities and equity on a date |

### Journal entries

Example request body for `POST /api/journal-entries` (a cash sale of 150.50):

```json
{
  "entryDate": "2026-12-19",
  "description": "Cash sale",
  "lines": [
    { "accountId": 12, "debit": 150.50 },
    { "accountId": 60, "credit": 150.50 }
  ]
}
```

Rules, checked before anything is saved (the entry and its lines are saved in one transaction):

- At least 2 lines, and total debits must equal total credits (400)
- Each line has either a debit or a credit, positive, at most 2 decimals (400)
- Only leaf accounts (accounts without sub-accounts) can be posted to (400), and an account that already has entries can't get sub-accounts (400)
- The entry date can't be in the future (400)
- Accounts and entries of other users look like they don't exist (404)
- Posted entries are never edited or deleted. `POST /{id}/reverse` creates a new entry dated today with debits and credits swapped and `reversalOfId` pointing to the original. An entry can be reversed only once, and a reversal can't be reversed (409).

### Reports

All reports are read-only, computed from journal lines on every request (no stored balances), and only ever show the logged-in user's data. Dates are optional: `asOf` and `to` default to today, `from` to the first entry. `includeZero=true` also lists accounts that have no lines.

- **Parent roll-ups:** an amount posted to `1110` also counts toward `1100` and `1000`. One recursive CTE (`WITH RECURSIVE`) in PostgreSQL pairs every account with all of its ancestors and sums the lines per ancestor, so the whole tree is totalled in a single query.
- **Signs:** ASSET and EXPENSE balances are debit minus credit; LIABILITY, EQUITY and REVENUE are credit minus debit. A normal balance is positive, so contra accounts such as accumulated depreciation (`2200` group) show as negative assets and reduce the total.
- **Trial balance:** totals add up leaf accounts only (parents would count the same amount twice), and `balanced` confirms debits = credits.
- **General ledger:** for a parent account it lists the lines of all its sub-accounts; the opening balance is everything before `from`.
- **Income statement:** sections `6000`, `7000`, `8000` and `9000`. The `8000` and `9000` folders hold both income and expenses, so total income and total expenses are added up per leaf account by its own type.
- **Balance sheet:** sections `1000`/`2000` (assets), `3000`/`4000` (liabilities) and `5000` (equity). There are no year-end closing entries yet, so all profit up to the date is shown as a computed equity line, `profitNotYetClosed`, and `balanced` checks Assets = Liabilities + Equity.

### Trying it in Postman

Import `postman/accounting-java-journal.postman_collection.json` and run the "Journal entries" folder, then the "Reports" folder, with the Collection Runner. The requests log in, find the account ids, and check every rule above with Postman tests; the Reports folder also checks that the reports agree with each other (ledger closing = trial balance, balance sheet profit = income statement profit). The collection uses a local test user (`nikoloz@test.com` / `password123`); register that user first, or change the login request.

## Frontend

A React single-page app in `frontend/` that uses only the API above.

- **Dashboard:** net profit for the year, total assets, liabilities and equity, a check that Assets = Liabilities + Equity, income and expenses by month (a bar chart with a table view), and the latest entries.
- **Chart of accounts:** the full tree with balances, search by code or name in English or Georgian, filters by type, and a dialog that adds a sub-account and shows the code it will get (`1210 0001`).
- **Journal:** all entries with date filters, search by description, entry number or account, and CSV export. An entry's page shows its lines and offers "Reverse" (after a confirmation) and "Copy as new".
- **New entry:** an account picker that works from the keyboard and only offers accounts you can post to, live debit and credit totals, a "Fill in the difference" button, and Ctrl+Enter to post. Errors from the server appear next to the line they belong to.
- **Reports:** trial balance, general ledger, income statement and balance sheet, with date presets, how many levels of the tree to show, CSV export and a print layout.
- **English or Georgian:** a switch in the top bar shows every account name in English (`nameEn`) or Georgian (`nameKa`).
- **Phones:** tables and the entry form rearrange themselves on narrow screens.

| New journal entry | Chart of accounts |
|---|---|
| ![The new entry form with a sale on credit and 18% VAT, balanced](docs/screenshots/new-entry.png) | ![The chart of accounts tree with two custom bank accounts under 1210](docs/screenshots/accounts.png) |
| **General ledger** | **Balance sheet** |
| ![The general ledger of a bank account with opening, running and closing balances](docs/screenshots/general-ledger.png) | ![The balance sheet with assets on the left and liabilities and equity on the right](docs/screenshots/balance-sheet.png) |

<p align="center"><img src="docs/screenshots/mobile.png" width="640" alt="The dashboard and the new entry form on a phone"></p>

The screenshots show a made-up company with a year of entries.

### How the frontend works

- **Money is never a JavaScript float.** In JavaScript `0.1 + 0.2` is `0.30000000000000004`, so the API client reads every decimal number in a response as a string (`src/lib/json.ts`), all sums are done in whole tetri (1/100 of a lari) with `BigInt` (`src/lib/money.ts`), and amounts go back to the API as strings such as `"150.50"`, which Jackson reads straight into a `BigDecimal`. The entry form also accepts a Georgian decimal comma: `1 234,5` is posted as `"1234.50"`.
- **Login:** the JWT is kept in `localStorage`. The app reads the token's expiry time and logs out by itself when it runs out or when the API answers 401, and after logging in again you are back on the page you were on. Logging out in one tab logs out the other tabs too. An httpOnly cookie would protect the token better against XSS; that change is part of the planned security hardening.
- **No CORS:** in development Vite forwards `/api` to `localhost:8080`, and in production a reverse proxy will do the same, so the app and the API always share one origin.
- **Few dependencies:** at run time only React and React Router. The HTTP client is a small `fetch` wrapper (`src/api/client.ts`) that adds the token and turns `ProblemDetail` errors, including field errors such as `lines[1].credit`, into messages. The styles are plain CSS with custom properties, and the chart is hand-written SVG.
- **Accessibility:** every field has a label, errors are linked to their fields and the first one gets focus after a failed submit, the account picker follows the ARIA combobox pattern, and dialogs are native `<dialog>` elements.
- **Tests:** 100 Vitest tests. Unit tests cover parsing and formatting money, dates, the account tree, CSV and the form rules. Page tests render whole screens with React Testing Library against a fake API, for example that `1 234,5` is posted as `"1234.50"`, that the picker offers only accounts you can post to, and that the app logs out when the server stops accepting the token. GitHub Actions runs lint, the tests and a production build on every push.

```
frontend/src
├── api/          fetch wrapper, endpoint paths, response types
├── auth/         token storage, login state, route guard
├── components/   layout, account picker, dialog, toasts, form fields
├── i18n/         English/Georgian switch for account names
├── lib/          money, dates, CSV, tree and chart helpers
├── pages/        one file or folder per screen
└── test/         test setup, fixtures and helpers
```

## Design notes

- Package by feature (`auth`, `account`, `journal`, `report`, ...)
- Money is `BigDecimal` in Java and `NUMERIC(15,2)` in the database, never `double`; balances are computed from journal lines, never stored
- Journal entries are never edited or deleted; mistakes are corrected with reversing entries (also enforced by a `UNIQUE` constraint on `reversal_of_id`)
- Entities that must not change have no setters and `updatable = false` columns; an entry owns its lines and saves them by cascade
- Every query is scoped to the owner; other users' records return 404, not 403
- Report queries use plain SQL through Spring's `JdbcClient` instead of JPA, because they return numbers, not entities
