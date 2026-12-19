# Frontend

The React app for the accounting API. The [main README](../README.md#frontend) shows what it does, with screenshots and the design decisions.

## Commands

Run these inside `frontend/`. `npm run dev` needs the backend running on port 8080; the tests don't.

| Command | What it does |
|---|---|
| `npm install` | Installs the dependencies (once, and again after `package.json` changes) |
| `npm run dev` | Starts the dev server on http://localhost:5173 and forwards `/api` to http://localhost:8080 |
| `npm test` | Runs all Vitest tests once |
| `npm run test:watch` | Runs the tests again on every save |
| `npm run lint` | Checks the code with ESLint |
| `npm run build` | Type-checks everything, then builds the production bundle into `dist/` |
| `npm run preview` | Serves `dist/` on http://localhost:4173, also forwarding `/api` |

## Where things are

- `src/App.tsx`: every route of the app.
- `src/api/client.ts`: the only place that calls `fetch`. It adds the token, reads decimal numbers as strings, and turns `ProblemDetail` responses into an `ApiError`.
- `src/auth/`: the token in `localStorage`, `AuthProvider` (logs out when the token expires or the API answers 401) and the `RequireAuth` route guard.
- `src/lib/`: helpers without React, each with its unit tests next to it: `money.ts`, `json.ts`, `dates.ts`, `tree.ts`, `csv.ts`, `chart.ts` and more.
- `src/pages/`: one component per screen, with the bigger screens' parts in subfolders.
- `src/components/`: pieces shared by several screens, such as the layout, the account picker and the dialog.
- `src/test/`: test setup (`setup.ts`), fake data (`fixtures.ts`), and `renderApp` and `mockApi` for page tests (`utils.tsx`).
