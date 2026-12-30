# TICO — IT ticketing system (front end)

<img src="src/assets/logoTico.png" alt="TICO logo" width="160">

TICO ("Tickets CoHispania") is an internal IT support tool that centralises IT support requests. Our team built it for CoHispania as our bootcamp final project. It is not in production there yet; that is expected in early 2027. Employees open tickets and follow them; admins assign, prioritise, answer and close them.

This repository is the web app. The REST API is in [tico-back](https://github.com/Charlottedoulcet/tico-back).

**Demo video** (1 min 38), also [on YouTube](https://youtu.be/R5T-vnOLpLM):

https://github.com/user-attachments/assets/275ca5e1-619e-4d6c-b65d-3ba6d5fc5465

## Screenshots

| Admin: all tickets | Ticket detail |
| --- | --- |
| ![All tickets](docs/screenshots/all-tickets.png) | ![Ticket detail](docs/screenshots/ticket-detail.png) |

| Employee: my tickets | Mobile |
| --- | --- |
| ![My tickets](docs/screenshots/employee.png) | <img src="docs/screenshots/mobile.png" alt="Mobile view" width="260"> |

## Run the whole app with one command

You only need Docker. Clone both repositories side by side:

```bash
git clone https://github.com/Charlottedoulcet/tico-back.git tico-back
git clone https://github.com/Charlottedoulcet/tico-front.git tico-front
cd tico-back
cp .env.example .env
```

Fill in `JWT_SECRET` (`openssl rand -hex 32`) and `MAILPIT_PASSWORD` in `.env`, then run `docker compose up --build` and open **http://localhost:5173** (use `localhost`, not `127.0.0.1`).

Demo accounts, password `demo1234` (local use only): `demo-admin@example.com` (admin), `ana@example.com` and `luis@example.com` (employees). More details in the [back-end README](https://github.com/Charlottedoulcet/tico-back#readme).

## Features

- Login, account activation and password reset with an emailed code
- Employees: create tickets, follow them, reply, reopen
- Admins: all tickets with filters and search, assignment, priority, status, closing message
- User and label management
- In-app notifications, responsive layout for mobile

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|loads the app| F["React app<br/>nginx :5173"]
    U -->|REST, session cookie + CSRF| B["Spring Boot API<br/>:8080"]
    B -->|JPA, Flyway| D[("PostgreSQL 16")]
    B -->|SMTP| M["Mailpit<br/>:8025"]
```

The app is a single-page application organised by role of the file: `pages/` (screens) → `components/` (UI) → `hooks/` (reusable logic) → `services/` (API calls through one Axios instance).

### Design decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Single-page app (React + Vite), separate from the API | Fluid navigation for an internal tool that needs no search engine ranking; front and back evolve independently | The whole app is JavaScript, and two repositories must stay in step |
| One Axios instance | Cookie, CSRF header and expired sessions are handled in one place | Every call depends on that configuration |
| React Context for authentication only, local state elsewhere | Little global data, so no Redux to set up and learn | No shared cache: screens fetch their data again |
| Material UI with one theme | Consistent, accessible components and responsive layout without writing them all | Heavier bundle and a Material look to work against |
| Routes guarded by role | Each user only sees their own screens | It is only comfort: the real permission check is in the API |
| Notifications by polling every 60 s | Much simpler than WebSockets | A notification can arrive up to a minute late |

## Tech stack

React 19 · Vite 8 · Material UI · React Router 7 · Axios · Vitest · Testing Library · MSW · Docker + nginx

```
src/
├── pages/        one component per route
├── components/   grouped by feature (tickets, users, labels, login…) plus common/
├── routes/       router and access guards
├── context/      authentication state
├── hooks/        data loading, infinite scroll, forms
├── services/     all calls to the API, through one Axios instance
├── styles/       MUI theme
├── utils/        formatting and helpers
└── tests/        unit and integration tests
```

## The team project

Built as the final project of the **FemCoders Bootcamp, 7–29 April 2026**, by a team of six.

| Role | Name | GitHub | LinkedIn |
| --- | --- | --- | --- |
| Product Owner | Leonela Rivas | [@Leonela88](https://github.com/Leonela88) | [LinkedIn](https://www.linkedin.com/in/leonela-rivas-28a706246/) |
| Scrum Master | Ingrid Lopez | [@Nuclea88](https://github.com/Nuclea88) | [LinkedIn](https://www.linkedin.com/in/ingrid-lopez-poveda/) |
| Developer | Anna Costa | [@annahico](https://github.com/annahico) | [LinkedIn](https://www.linkedin.com/in/annahico/) |
| Developer | Maria Jose Ozta | [@majoz-t](https://github.com/majoz-t) | [LinkedIn](https://www.linkedin.com/in/maria-jose-ozta) |
| Developer | Sukaina Hadani | [@sukisu91-alt](https://github.com/sukisu91-alt) | [LinkedIn](https://www.linkedin.com/in/sukaina-hadani-97161b394) |
| Developer | Marie-Charlotte Doulcet | [@Charlottedoulcet](https://github.com/Charlottedoulcet) | [LinkedIn](https://www.linkedin.com/in/marie-charlottedoulcet/) |

## My part (Marie-Charlotte Doulcet)

**During the bootcamp, front end:**

- The base of the app: MUI theme, Axios instance, authentication context, protected routes and role guards
- Login, account activation and password reset screens, with a reusable code input and page layout
- User management: deactivation, filters and pagination
- Unit tests and integration tests with MSW

**After the bootcamp, on my own:** I took the project further: cookie-based session with CSRF protection, clearer error handling, fixes found by testing every screen, CI and Docker. I did this with my own "software factory", a pipeline of AI agents: I write and prioritise the tickets, the agents build and review them, and I review and merge the result.

## Development without Docker

Node.js 22.12.0 (see `.nvmrc`, minimum 20.19.0) and the API running on `http://localhost:8080`.

```bash
npm ci
cp .env.example .env   # VITE_API_URL=http://localhost:8080
npm run dev
```

## Tests

```bash
npm test -- --run      # all tests once
npm run test:coverage  # coverage report
npm run lint
npm run build
```

CI runs install, lint, tests and build on every pull request.

## More documentation

- [Front-end notes: routes, authentication, design system, Docker image](docs/FRONT.md)
