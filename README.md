# Accounting App (Java / Spring Boot)

[![CI](https://github.com/alimbaraa/accounting-java/actions/workflows/ci.yml/badge.svg)](https://github.com/alimbaraa/accounting-java/actions/workflows/ci.yml)

A multi-user double-entry accounting web application built around the Georgian chart of accounts (206 accounts, English and Georgian names). This is a rebuild of an earlier Python/FastAPI version, focused on clean engineering: Flyway migrations, correct money handling, tests, and Docker.

## Status

Work in progress. Done so far:

- User registration and login with JWT (Spring Security OAuth2 resource server, HS256, BCrypt)
- PostgreSQL schema managed by Flyway (Hibernate only validates)
- Every new user gets their own copy of the 206-account chart, seeded in the same transaction as registration
- Accounts API: list the chart, create custom sub-accounts with generated codes (`1110 0001`), inherited type, sibling name check
- Journal entries (double-entry): post, list, view and reverse entries, with debits = credits, leaf-only posting and no edits or deletes
- Global error handling with `ProblemDetail`, including field-level validation errors
- Unit tests (JUnit 5, Mockito) and integration tests against a real PostgreSQL (Testcontainers), run on every push by GitHub Actions

Planned: ledger, trial balance, income statement, balance sheet, React frontend, deployment, security hardening.

## Tech stack

- Java 21, Spring Boot 4, Spring Data JPA, Spring Security
- PostgreSQL 17 (Docker), Flyway
- Maven
- JUnit 5, Mockito, AssertJ, Testcontainers
- GitHub Actions (CI)
- React + TypeScript + Vite (frontend not started yet)

## Running locally

Prerequisites: JDK 21, Docker Desktop, Windows PowerShell.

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

## Running the tests

Docker Desktop must be running: the tests start their own throwaway PostgreSQL container, so they never touch your local data and need no secrets.

```powershell
cd backend
.\mvnw.cmd test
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

### Trying it in Postman

Import `postman/accounting-java-journal.postman_collection.json` and run the "Journal entries" folder with the Collection Runner. The requests log in, find the account ids, and check every rule above with Postman tests. The collection uses a local test user (`nikoloz@test.com` / `password123`); register that user first, or change the login request.

## Design notes

- Package by feature (`auth`, `account`, `journal`, ...)
- Money is `BigDecimal` in Java and `NUMERIC(15,2)` in the database, never `double`; balances will be computed from journal lines, never stored
- Journal entries are never edited or deleted; mistakes are corrected with reversing entries (also enforced by a `UNIQUE` constraint on `reversal_of_id`)
- Entities that must not change have no setters and `updatable = false` columns; an entry owns its lines and saves them by cascade
- Every query is scoped to the owner; other users' records return 404, not 403
