# Basket Stats - Management API

Backend microservice responsible for authentication and core application data management within the **Basket Stats** platform.

The service provides REST APIs for managing users, teams, players, seasons, and games. It is built with **Node.js**, **Express 5**, and **TypeScript**, using **PostgreSQL (Supabase)** as its database.

The Management API is one of the two backend microservices consumed by the Basket Stats frontend (`basket-stats-frontend`).

---

## Responsibilities

- User registration and authentication.
- JWT token generation and validation.
- Role-based authorisation (`admin`, `coach`, `dt`, `player`, `service`).
- CRUD management for teams, players, seasons, and games.
- Game result updates (including automated updates triggered by the Analytics API).
- PostgreSQL data persistence.
- Cross-service communication with the Analytics API to clean up related statistics when games, teams, or players are deleted.

---

## Architecture

The service follows a modular REST API architecture organised into routes, handlers, middleware, models, and database access.

```text
                    ┌──────────────────────┐
                    │      Frontend        │
                    │  React + TypeScript  │
                    └──────────┬───────────┘
                               │
                               │ HTTPS / REST (/management)
                               ▼
                    ┌──────────────────────┐
                    │   Management API     │
                    │ Node.js + Express 5  │
                    │     TypeScript       │
                    └──────────┬───────────┘
                               │
                 ┌─────────────┴─────────────┐
                 │                           │
                 ▼                           ▼
        ┌──────────────────┐       ┌──────────────────┐
        │    Supabase      │       │   Analytics API  │
        │   PostgreSQL     │       │                  │
        │                  │       │ Related stats    │
        │ • Users          │       │ cleanup          │
        │ • Teams          │       │                  │
        │ • Players        │       │                  │
        │ • Seasons        │       │                  │
        │ • Games          │       │                  │
        └──────────────────┘       └──────────────────┘
```

### Project Structure

```text
src/
├── db/          # PostgreSQL connection pool and schema helpers
├── handlers/    # Business logic and database operations
├── middleware/  # JWT authentication and role-based authorisation
├── models/      # TypeScript interfaces and domain models
├── routes/      # HTTP endpoint definitions and access rules
├── index.ts     # Express app setup and middleware registration
└── server.ts    # HTTP server entry point
```

---

## Main Features

### Authentication & Authorisation
- User registration (`POST /auth/register`) and login (`POST /auth/login`).
- Password hashing with `bcrypt`.
- Stateless JWT generation and verification via `src/middleware/authMiddleware.ts`.
- Role-based access control enforced at route level via `src/middleware/authoriseRoles.ts`.
- Newly registered users receive the `player` role by default.

### Teams
- Full CRUD operations (`GET`, `POST`, `PUT`, `DELETE`).
- Referential integrity protection: teams cannot be deleted while linked to players, seasons, or games.

### Players
- Full CRUD operations plus filtering by team (`GET /teams/:teamId/players`).
- Stores full name, jersey number, position, physical metrics, date of birth, and optional photo URL.

### Seasons
- Full CRUD operations for tournament/league seasons.

### Games
- Full CRUD operations plus dedicated result updates (`PATCH /games/:id/result`).
- Supports friendly-match flags, status tracking (`scheduled`, `completed`), venue/location, scores, and optional video URLs.

---

## API Endpoints

### Authentication

| Method | Endpoint         | Access | Description                          |
|:-------|:-----------------|:-------|:-------------------------------------|
| `POST` | `/auth/register` | Public | Register a new user                  |
| `POST` | `/auth/login`    | Public | Authenticate a user and return a JWT |

### Teams

| Method   | Endpoint     | Access        | Description             |
|:---------|:-------------|:--------------|:------------------------|
| `GET`    | `/teams`     | Public        | List all teams          |
| `GET`    | `/teams/:id` | Public        | Retrieve a team by ID   |
| `POST`   | `/teams`     | Admin / Coach | Create a new team       |
| `PUT`    | `/teams/:id` | Admin / Coach | Update an existing team |
| `DELETE` | `/teams/:id` | Admin / Coach | Delete a team           |

### Players

| Method   | Endpoint                 | Access        | Description                      |
|:---------|:-------------------------|:--------------|:---------------------------------|
| `GET`    | `/players`               | Public        | List all players                 |
| `GET`    | `/players/:id`           | Public        | Retrieve a player by ID          |
| `GET`    | `/teams/:teamId/players` | Public        | List players belonging to a team |
| `POST`   | `/players`               | Admin / Coach | Create a new player              |
| `PUT`    | `/players/:id`           | Admin / Coach | Update an existing player        |
| `DELETE` | `/players/:id`           | Admin / Coach | Delete a player                  |

### Seasons

| Method   | Endpoint       | Access | Description               |
|:---------|:---------------|:-------|:--------------------------|
| `GET`    | `/seasons`     | Public | List all seasons          |
| `GET`    | `/seasons/:id` | Public | Retrieve a season by ID   |
| `POST`   | `/seasons`     | Admin  | Create a new season       |
| `PUT`    | `/seasons/:id` | Admin  | Update an existing season |
| `DELETE` | `/seasons/:id` | Admin  | Delete a season           |

### Games

| Method   | Endpoint            | Access                       | Description                                 |
|:---------|:--------------------|:-----------------------------|:--------------------------------------------|
| `GET`    | `/games`            | Public                       | List all games                              |
| `GET`    | `/games/:id`        | Public                       | Retrieve a game by ID                       |
| `POST`   | `/games`            | Admin                        | Create a new game                           |
| `PUT`    | `/games/:id`        | Admin                        | Update an existing game                     |
| `PATCH`  | `/games/:id/result` | Admin / Coach / DT / Service | Update game scores and status               |
| `DELETE` | `/games/:id`        | Admin                        | Delete a game and trigger analytics cleanup |

### Service & Health

| Method | Endpoint      | Access        | Description          |
|:-------|:--------------|:--------------|:---------------------|
| `GET`  | `/health`     | Public        | Service health check |
| `GET`  | `/auth-check` | Authenticated | Verify JWT validity  |

---

## Authentication Header & Roles

Protected routes require a Bearer token in the `Authorization` header:

```http
Authorization: Bearer <token>
```

Supported roles:
- `admin`
- `coach`
- `dt`
- `player`
- `service` (used internally by `analytics-api-node` to update game results)

---

## Database

The Management API connects to **Supabase PostgreSQL** via `pg` (`src/db/pool.ts`).

### Core Entities & Relationships

```text
Team
├── Players
├── Seasons
└── Games

Season
└── Games

Game
├── Home Team
└── Away Team

Users
```

---

## Tech Stack

- **Runtime & Language:** Node.js, TypeScript `^6.0.3`
- **Framework:** Express `^5.2.1`
- **Database:** PostgreSQL (Supabase) via `pg ^8.20.0`
- **Security & Auth:** `jsonwebtoken ^9.0.3`, `bcrypt ^6.0.0`, `cors ^2.8.6`
- **Configuration & Dev Tooling:** `dotenv ^17.4.2`, `ts-node-dev ^2.0.0`, `tsx ^4.22.0`

---

## Environment Variables

Create a `.env` file in the project root with the following variables:

```env
PORT=3000
DATABASE_URL=postgresql://<user>:<password>@<host>:<port>/<database>
JWT_SECRET=your_jwt_secret
FRONTEND_URL=[https://147.15.10.181.nip.io](https://147.15.10.181.nip.io)
ANALYTICS_API_URL=http://analytics-api:3001
```

- `PORT`: Listening port (`3000` in Docker Compose production; `8080` or `3000` in local development).
- `DATABASE_URL`: PostgreSQL connection string (Supabase pooler in production).
- `JWT_SECRET`: Secret key used to sign and verify JWT tokens.
- `FRONTEND_URL`: Authorised CORS origin for the frontend application.
- `ANALYTICS_API_URL`: Internal Docker network URL (`http://analytics-api:3001`) or local URL used to delete related game/team/player statistics.

---

## Installation & Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure your `.env` file.

3. Start the development server with hot reload:
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   ```

5. Run the compiled server:
   ```bash
   npm start
   ```

---

## Production Deployment

The Management API is dockerized and deployed on an **Oracle Cloud VPS** behind a **Nginx** reverse proxy with HTTPS (`https://147.15.10.181.nip.io/management`).

### VPS Infrastructure

| Property           | Value                                                                              |
|:-------------------|:-----------------------------------------------------------------------------------|
| **Provider**       | Oracle Cloud Infrastructure (OCI)                                                  |
| **Region**         | São Paulo (`sa-saopaulo-1`)                                                        |
| **OS**             | Ubuntu 24.04 LTS                                                                   |
| **Instance Shape** | `VM.Standard.E2.1.Micro` (1 OCPU, 1 GB RAM)                                        |
| **Orchestration**  | Docker & Docker Compose (`management-api` on port `3000`)                          |
| **Reverse Proxy**  | Nginx with SSL/TLS (`nip.io`) routing `/management` → `http://management-api:3000` |

---

## Related Services

| Repository                                                                                                   | Responsibility                                            |
|:-------------------------------------------------------------------------------------------------------------|:----------------------------------------------------------|
| [`basket-stats-frontend`](https://github.com/Edgarmontenegro123/basket-stats-frontend)                       | React + TypeScript user interface & Swish AI assistant    |
| [`basket-stats-management-api-node`](https://github.com/Edgarmontenegro123/basket-stats-management-api-node) | Authentication, users, teams, players, seasons, and games |
| [`basket-stats-analytics-api-node`](https://github.com/Edgarmontenegro123/basket-stats-analytics-api-node)   | PDF box-score ETL, statistics, rankings, and AI gateway   |

---

## Author

**Edgar Montenegro**