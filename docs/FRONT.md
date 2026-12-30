# Front-end notes

## Routes

| Route | Page | Access |
| --- | --- | --- |
| `/login` | Login | Public |
| `/activation` | Account activation | Public |
| `/reset-password` | Password reset | Public |
| `/my-tickets` | My tickets | Logged in |
| `/tickets` | New ticket | Logged in |
| `/detail-ticket/:id` | Ticket detail | Logged in |
| `/all-tickets` | All tickets | Admin |
| `/assigned` | Assigned to me | Admin |
| `/users` | Users | Admin |
| `/labels` | Labels | Admin |
| `*` | Not found | Public |

`/` redirects to `/login`. A logged-in user opening `/login` goes to their home page. A route error shows an error page with a reload button.

## Authentication

- The session is an HttpOnly cookie set by `POST /login`. The front end never reads it, and stores no token or user in `localStorage`.
- On load, `AuthContext` calls `GET /api/auth/me`; protected routes wait for the answer.
- `ProtectedRoute` requires a session, `RoleRoute` restricts admin pages.
- `services/api.js` adds `X-CSRF-TOKEN` (kept in memory) to writes, and on a 401 redirects to `/login?expired=1`, except on public pages.
- Logout is shared with other tabs through a `BroadcastChannel`. If the server call fails, the user is logged out locally and warned, with a retry button.

## API calls

Every service in `src/services/` uses the same Axios instance (`VITE_API_URL`, `withCredentials: true`) and returns the response body. Ticket changes send the loaded `version`: a 409 means someone else changed the ticket.

## Design system

Everything is in `src/styles/theme.js`: CoHispania orange `#f28a2e`, navy `#202B45`, Inter font. Add MUI overrides there rather than inline styles.

## Tests

`src/tests/` holds unit tests (components alone) and `integration/` (real components and `AuthProvider`, API simulated with MSW).

## Docker image

The `Dockerfile` builds with Node and serves with nginx on port 80.

```bash
docker build --build-arg VITE_API_URL=https://api.example.com -t tico-front .
docker run -p 8080:80 tico-front
```

- `VITE_API_URL` is fixed at **build time** and also used in the Content-Security-Policy: rebuild to change it.
- nginx serves `index.html` for app routes, 404 for missing files, and sets `X-Frame-Options`, `X-Content-Type-Options` and `Content-Security-Policy`.

## Static hosting

The project has no production server. To host the front end as a static site (for example on Render): build command `npm ci && npm run build`, publish `dist`, set `VITE_API_URL`, and rewrite `/*` to `/index.html`. The back end's `render.yaml` can create everything at once.
