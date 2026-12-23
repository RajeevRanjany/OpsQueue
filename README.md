# QuickOps Ops Queue

A small queue for operational requests. A coordinator adds requests, runs the assignment, and sees who got what. If a request can't be assigned, it stays in the list with the reason.

![Ops Queue screenshot](docs/screenshot.png)

## Getting started

You need Node.js 22 or newer. Nothing else: the data lives in a local SQLite file.

```bash
git clone https://github.com/RajeevRanjany/OpsQueue
cd OpsQueue
npm ci
npm run dev
```

Open http://localhost:3000. On first load the database is created and filled from `seed.json`.

For a production build: `npm run build` then `npm start`.

Run the tests with `npm test`. Each test uses its own temporary database, so your `data/` folder is never touched. `npm run lint` and `npm run typecheck` are also available.

To reset the data, stop the server and delete the database. It is recreated on the next start:

```bash
rm -f data/quickops.db*
```

The database path can be changed with `DATABASE_PATH` (see `.env.example`).

## API

| Method | Route | What it does |
|---|---|---|
| GET | `/api/agents` | Agents with skills and capacity used / left |
| GET | `/api/requests` | All requests with their agent or reason |
| POST | `/api/requests` | Create a request |
| POST | `/api/assignments/run` | Run the assignment |

```bash
curl http://localhost:3000/api/agents
curl http://localhost:3000/api/requests

curl -X POST http://localhost:3000/api/requests \
  -H 'content-type: application/json' \
  -d '{"title":"Fix login page","priority":2,"skill":"ui","effortPoints":3}'

curl -X POST http://localhost:3000/api/assignments/run
```

A run returns a summary like:

```json
{ "assignedCount": 6, "assigned": [{ "requestId": "R101", "agentId": "A2" }], "unassignedIds": ["R105", "R106", "R108"], "unassigned": [{ "requestId": "R105", "reason": "no_matching_skill" }] }
```

Errors always look like this:

```json
{ "error": { "code": "validation_error", "message": "Request is invalid", "fields": { "title": "Title must be 3 to 120 characters" } } }
```

Bad JSON gives `400 invalid_json`, invalid fields give `400 validation_error`, a non-JSON content type gives `415 unsupported_media_type`, and anything unexpected gives `500 internal_error`.

## Design Notes

**Data model.** Four tables: `agents`, `agent_skills`, `requests` and `meta`. A request has either an assigned agent or an unassigned reason, never both. Remaining capacity is not stored; it is calculated from the assigned requests, so it can't get out of sync. The seed runs once and a `seeded` flag in `meta` stops it running again after a restart.

**Code layout.** The assignment logic lives in `src/domain` and is a pure function with no database access, which makes it easy to test. All SQL is in `src/server/repository.ts`, and `service.ts` wraps each operation in a transaction.

**How assignment works.**

1. Take the requests that don't have an agent yet. Sort them by priority, then by creation time, then by ID.
2. For each agent, work out how much capacity is left after everything already assigned to them.
3. Go through the requests in order. An agent can take one if they have the skill and enough capacity left. Pick the agent with the most capacity left afterwards; if two are equal, the lower ID wins.
4. If no agent has the skill, the reason is "No agent has this skill". If someone has the skill but not enough capacity, it's "No agent has enough capacity".

The whole run happens inside one database transaction, so two runs at the same time can't overload an agent. Existing assignments are never changed, so running it twice in a row changes nothing.

**Assumptions.**

- IDs are compared as numbers, so `R999` comes before `R1000` and `A2` before `A10`.
- A new request has no reason until the next run. The UI shows "Waiting for assignment run".
- Every run re-checks all unassigned requests and updates their reasons.
- A new high-priority request never takes capacity away from an existing assignment.
- Titles are trimmed before the length check. Unknown fields like `id` or `createdAt` are rejected.
- Filtering happens in the browser, which is fine for this amount of data.
- I used ESLint 9 and TypeScript 6.0 because the Next.js lint plugins don't support newer versions yet.

**What I'd add next.** A way to mark requests as done so they free up the agent's capacity, plus a history of assignment runs.

**If it needed to grow.** Pagination and server-side filtering, moving to PostgreSQL (only `src/server` would need to change), and login so several teams can use it.

## Incomplete

None.

Time spent: 3 Hours
