\# Accounting App (Java / Spring Boot)



A multi-user double-entry accounting web application built around the Georgian chart of accounts (206 accounts, English and Georgian names). This is a rebuild of an earlier Python/FastAPI version, focused on clean engineering: Flyway migrations, correct money handling, tests, and Docker.



\## Status



Work in progress. Done so far:



\- User registration and login with JWT (Spring Security OAuth2 resource server, HS256, BCrypt)

\- PostgreSQL schema managed by Flyway (Hibernate only validates)

\- Every new user gets their own copy of the 206-account chart, seeded in the same transaction as registration

\- Global error handling with `ProblemDetail`



Planned: account API, journal entries (double-entry), ledger, trial balance, income statement, balance sheet, customers/vendors, invoices, audit log, tests, React frontend.



\## Tech stack



\- Java 21, Spring Boot 4, Spring Data JPA, Spring Security

\- PostgreSQL 17 (Docker), Flyway

\- Maven

\- React + TypeScript + Vite (frontend not started yet)



\## Running locally



Prerequisites: JDK 21, Docker Desktop, Windows PowerShell.



\### 1. Create the secrets (one time)



Secrets are read from environment variables and are never stored in the repo. In PowerShell:



```powershell

\# Database password (48 hex characters)

$bytes = New-Object byte\[] 24

\[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)

setx DB\_PASSWORD (-join ($bytes | ForEach-Object { $\_.ToString("x2") }))



\# JWT signing key (32 random bytes, Base64)

$bytes = New-Object byte\[] 32

\[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)

setx JWT\_SECRET (\[Convert]::ToBase64String($bytes))

```



Open a \*\*new\*\* terminal afterwards so the variables are visible.



\### 2. Start the database



```powershell

docker compose up -d

```



\### 3. Start the backend



```powershell

cd backend

.\\mvnw.cmd spring-boot:run

```



The API runs on http://localhost:8080. Flyway creates the schema on first start.



\## API (so far)



| Method | Path | Description |

|---|---|---|

| POST | `/api/auth/register` | Create a user (also seeds their chart of accounts) |

| POST | `/api/auth/login` | Returns a Bearer access token |

| GET | `/api/me` | Current user (requires a token) |



\## Design notes



\- Package by feature (`auth`, `account`, ...)

\- Money will use `BigDecimal`; balances are computed from journal lines, never stored

\- Journal entries are never deleted; mistakes are corrected with reversing entries

\- Every query is scoped to the owner; other users' records return 404

