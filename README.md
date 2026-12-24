# DocChat

DocChat is a document question-answering app. Upload PDF or text-based documents, ask questions about them, and get answers grounded in retrieved document excerpts. Retrieval combines vector similarity search with PostgreSQL full-text search and fuses the two rankings with Reciprocal Rank Fusion (RRF).

## Features

- Register or sign in with an account; sessions are stored in HTTP-only cookies.
- Upload PDF, TXT, and Markdown files (maximum upload size: 10 MB).
- Extract and chunk document text, generate embeddings with Gemini, and index the chunks in PostgreSQL with pgvector.
- Search using both vector similarity and PostgreSQL full-text search.
- Stream answers and source references to the browser.
- Save notes through a Gemini tool backed by an MCP notes server.
- Use Redis for BullMQ ingestion jobs and embedding caching.

## Screenshots

### Login

Open <http://localhost:5173>, choose **Log in**, and enter the email address and password for your account.

![DocChat login screen](docs/login.png)

### Chat

After signing in, upload documents and ask questions from the chat screen.

![DocChat chat screen](docs/chat.png)

## Prerequisites

- Docker Desktop with Docker Compose, or Docker Engine with the Compose plugin.
- A Google Gemini API key.
- For running the client or server outside Docker: Node.js 22+ and npm.

## Step-by-step: run with Docker Compose

Run these commands from the repository root.

### 1. Configure environment variables

Create a file named `.env` in the repository root:

```dotenv
POSTGRES_USER=docchat
POSTGRES_PASSWORD=choose_a_password
POSTGRES_DB=docchat
GEMINI_API_KEY=your_gemini_api_key

# Optional; these are the defaults.
GEMINI_CHAT_MODEL=gemini-2.5-flash
GEMINI_EMBED_MODEL=gemini-embedding-001
```

Keep `.env` private; it is excluded from Git.

### 2. Start the application

```sh
docker compose up --build
```

The first build may take a few minutes. Compose starts PostgreSQL with pgvector, Redis, the API server, and the web client. PostgreSQL is initialized from [`db/init.sql`](db/init.sql) the first time its data volume is created.

### 3. Open DocChat

- Web app: <http://localhost:5173>
- API health check: <http://localhost:4000/health>

On first use, select **Sign up** and create an account. To return later, select **Log in** and use your email address and password.

The health endpoint should return:

```json
{"ok":true}
```

### 4. Upload a document and ask a question

1. Use the upload button in the chat input to select a PDF, TXT, or Markdown file.
2. Wait for the document status in the sidebar to change from `queued` to `ready`.
3. Ask a question about the document. The chat displays the retrieved sources and streams the response.
4. Ask DocChat to save a note to use the notes tool; saved notes appear in the Notes panel.

To stop the containers, press `Ctrl+C`. To stop them in the background, use:

```sh
docker compose down
```

This keeps the PostgreSQL data volume. Do not remove that volume unless you intend to delete the database contents.

## Existing database: apply the full-text search migration

The `init.sql` script runs only when PostgreSQL initializes a **new, empty** data volume. If your database already exists and search reports that `content_tsv` does not exist, apply [`db/migrations/0001_add_chunks_content_tsv.sql`](db/migrations/0001_add_chunks_content_tsv.sql) to the same database used by the server.

For example, open the SQL file in pgAdmin, connect to the DocChat database, and execute it. The migration adds a generated `tsvector` column and its GIN index. It is safe to run more than once.

Existing databases must also apply [`db/migrations/0002_add_user_authentication.sql`](db/migrations/0002_add_user_authentication.sql) before starting the updated server. It adds user profile/password fields and revocable login sessions. The case-insensitive email index requires existing email addresses to be unique after lowercasing; resolve any duplicates before applying it.

## Run the client and server locally (optional)

You can run PostgreSQL and Redis in Docker, then run the Node apps directly for development.

### 1. Start the dependencies

Create the root `.env` as described above, then run:

```sh
docker compose up -d postgres redis
```

For an existing database, apply both SQL migrations before using the app.

### 2. Start the server

The server reads environment variables from its process; it does not automatically load the root `.env` file when run locally. Set these variables in the server terminal, substituting the password and API key from your configuration.

PowerShell:

```powershell
$env:DATABASE_URL = "postgres://docchat:YOUR_PASSWORD@localhost:5432/docchat"
$env:REDIS_URL = "redis://localhost:6379"
$env:GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"
$env:CLIENT_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
cd server
npm ci
npm run dev
```

If you chose different PostgreSQL credentials or a different database name, update `DATABASE_URL` accordingly. URL-encode special characters in the password.

### 3. Start the client

In a second terminal:

```powershell
$env:VITE_API_URL = "http://localhost:4000"
cd client
npm ci
npm run dev
```

Open <http://localhost:5173>.

## Configuration

| Variable | Required | Default / purpose |
| --- | --- | --- |
| `POSTGRES_USER` | For Docker Compose | PostgreSQL user |
| `POSTGRES_PASSWORD` | For Docker Compose | PostgreSQL password |
| `POSTGRES_DB` | For Docker Compose | PostgreSQL database name |
| `GEMINI_API_KEY` | Yes | API key used for chat and embeddings |
| `DATABASE_URL` | For local server runs | PostgreSQL connection URL; Compose sets this for the server |
| `REDIS_URL` | No | Redis connection URL; defaults to `redis://localhost:6379` |
| `GEMINI_CHAT_MODEL` | No | Chat model; defaults to `gemini-2.5-flash` |
| `GEMINI_EMBED_MODEL` | No | Embedding model; defaults to `gemini-embedding-001` |
| `CLIENT_ORIGIN` | No | One allowed browser origin (backward-compatible setting) |
| `CLIENT_ORIGINS` | No | Comma-separated allowed browser origins; defaults to localhost and 127.0.0.1 on port 5173 |
| `VITE_API_URL` | No | Client API URL; defaults to `http://localhost:4000` |
| `NODE_ENV` | No | Set to `production` behind HTTPS to enable Secure session cookies |

## Useful commands

```sh
# View running services
docker compose ps

# Follow all service logs
docker compose logs -f

# Follow only API logs
docker compose logs -f server

# Rebuild after changing dependencies or Docker configuration
docker compose up --build

# Build the client locally
cd client
npm run build

# Lint the client
npm run lint
```

The server package does not currently define an automated test suite.

## Project layout

```text
client/                 React + TypeScript + Vite web app
server/src/routes/      Upload, chat, and notes API routes
server/src/services/    Embedding, Redis, chunking, and hybrid retrieval
server/src/queue/       BullMQ document ingestion worker
server/src/mcp/         MCP server and client for notes tools
server/src/db/          PostgreSQL connection and Drizzle schema
db/init.sql             Fresh database initialization
db/migrations/          SQL migrations for existing databases
docker-compose.yml      Local PostgreSQL, Redis, API, and client services
```

## API overview

- `GET /health` — API health check.
- `POST /auth/register` — create an account with `{ "name", "email", "password" }`; sets an HTTP-only session cookie.
- `POST /auth/login` — sign in with `{ "email", "password", "remember" }`; `remember` is optional.
- `GET /auth/me` — return the signed-in user.
- `POST /auth/logout` — revoke the current session and clear its cookie.
- `POST /upload` — upload a file as multipart form data using the `file` field.
- `GET /upload` — list uploaded documents and their processing status.
- `POST /chat` — ask a question; returns newline-delimited JSON events while streaming.
- `GET /notes` — list saved notes.

## Notes and limitations

- Passwords are stored as scrypt hashes. Session tokens are random, stored hashed in PostgreSQL, and sent in HTTP-only, SameSite=Lax cookies. Set `NODE_ENV=production` when serving the API over HTTPS so cookies also use the Secure attribute.
- Registration and sign-in are rate-limited through Redis. Set `CLIENT_ORIGINS` to the exact browser origins used by your deployment; credentialed API requests do not allow wildcard origins.
- The chat API allows up to 20 requests per minute per user.
- Uploaded files are processed asynchronously. PDF files are parsed as PDFs; other uploaded files are decoded as text.
- PostgreSQL initialization scripts are not rerun when the existing `pgdata` volume is reused. Use the migration files to update an existing database.
