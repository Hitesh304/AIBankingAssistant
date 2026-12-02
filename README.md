# AI Banking Assistant

A personal-finance demo application with transaction management, financial summaries, visual analytics, and an AI banking chatbot. The interface is branded **Northstar**.

> **Important:** This is an educational/demo project. It is not connected to a real bank and must not be used to store real banking credentials or sensitive financial data.

## Features

- Demo user registration and sign-in
- Account overview with balance, income, expenses, and net savings
- Create, view, update, and delete transactions
- Search and filter transaction history
- Cash-flow and expense-category visualisations
- AI chatbot powered by Google Gemini, LangChain, and LangGraph
- Account-scoped read-only financial context for chatbot answers
- SQLite persistence through SQLAlchemy
- Separate backend and frontend start scripts

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, Recharts, Lucide |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| Database | SQLite, SQLAlchemy |
| AI assistant | Google Gemini, LangChain, LangGraph |
| Configuration | python-dotenv, environment variables |

## Architecture

The application uses a simple client-server architecture. The React frontend communicates with the FastAPI backend over HTTP. FastAPI validates requests, uses SQLAlchemy to read and update SQLite data, and returns JSON responses. The chatbot receives account-scoped context through a LangGraph tool and asks Gemini to produce a natural-language response.

```mermaid
flowchart TB
    U[User] --> UI[React + Vite Frontend]
    UI -->|HTTP / JSON| API[FastAPI Backend]
    API --> AUTH[Demo Authentication]
    API --> ROUTES[Account & Transaction Routes]
    ROUTES --> CRUD[Account / Transaction Functions]
    CRUD --> ORM[SQLAlchemy ORM]
    ORM --> DB[(SQLite Database)]
    API --> CHAT[Chat Endpoint]
    CHAT --> GRAPH[LangGraph Workflow]
    GRAPH --> TOOL[Banking Data Tool]
    TOOL --> CTX[Account-scoped Context Helpers]
    CTX --> ORM
    GRAPH --> LLM[Google Gemini]
    LLM --> GRAPH
    GRAPH --> API
    API -->|JSON response| UI
```

### Request flow

1. The user signs in through the React interface.
2. The frontend sends API requests with the demo `X-User-ID` header.
3. FastAPI resolves the user and scopes account and transaction operations to that user.
4. SQLAlchemy performs database operations against SQLite.
5. For a chatbot question, the backend invokes a LangGraph workflow.
6. The graph can call the `get_banking_data` tool, which retrieves that account's details, financial summary, and transaction history.
7. Gemini generates an answer from the supplied banking context. The chatbot is designed to be read-only.

### Backend modules

| File | Responsibility |
| --- | --- |
| `main.py` | FastAPI application, startup, routes, and request orchestration |
| `database.py` | SQLite engine, SQLAlchemy base, and database sessions |
| `models.py` | User, Account, and Transaction ORM models and relationships |
| `schemas.py` | Pydantic request and response validation |
| `auth.py` | Demo user lookup and password verification |
| `accounts.py` | Account database operations |
| `transactions.py` | Transaction create, read, update, and delete operations |
| `chatbot_context.py` | Account-scoped account, transaction, and summary context |
| `llm.py` | Gemini model setup, LangGraph workflow, and chatbot execution |

## Database model

The database contains three main entities:

- **User**: stores a demo user's name, email, and password value.
- **Account**: belongs to one user and stores account details and the current balance.
- **Transaction**: belongs to one account and stores amount, type, category, description, and date.

Relationships:

- One `User` has one `Account`.
- One `Account` has many `Transaction` records.
- Foreign keys connect `accounts.user_id` to `users.id` and `transactions.account_id` to `accounts.id`.

## API endpoints

All application endpoints are under `/api`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Register a demo user and account |
| POST | `/auth/login` | Sign in a demo user |
| GET | `/accounts` | List the signed-in user's account |
| GET | `/accounts/{account_id}` | Get an account |
| POST | `/accounts` | Create an account |
| PUT | `/accounts/{account_id}` | Update account details |
| DELETE | `/accounts/{account_id}` | Delete an account |
| GET | `/transactions` | List transactions; supports search, category, and type filters |
| GET | `/transactions/{transaction_id}` | Get one transaction |
| POST | `/transactions` | Create a transaction |
| PUT | `/transactions/{transaction_id}` | Update a transaction |
| DELETE | `/transactions/{transaction_id}` | Delete a transaction |
| GET | `/summary` | Get balance and financial summary |
| GET | `/chat/context` | Get account-scoped chatbot context |
| POST | `/chat` | Ask the AI banking assistant |

Interactive API documentation is available at `http://127.0.0.1:8001/docs` while the backend is running.

## Project structure

```text
AIBankingAssistant/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── auth.py
│   │   ├── accounts.py
│   │   ├── transactions.py
│   │   ├── chatbot_context.py
│   │   └── llm.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── AuthScreen.jsx
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── START_BACKEND.bat
└── START_FRONTEND.bat
```

Local-only files such as the SQLite database, virtual environment, installed Node packages, build output, and real environment file are intentionally excluded from version control.

## Setup and run (Windows)

### 1. Clone the repository

```powershell
git clone https://github.com/Hitesh304/AIBankingAssistant.git
cd AIBankingAssistant
```

### 2. Set up the backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Add your own Gemini API key to `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Return to the project root before starting the frontend or using the batch files.

### 3. Set up and run the application

From the project root, open two terminals:

**Terminal 1 — backend**

Double-click `START_BACKEND.bat`, or run:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

**Terminal 2 — frontend**

Double-click `START_FRONTEND.bat`, or run:

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5175
```

Open the frontend at [http://127.0.0.1:5175](http://127.0.0.1:5175).

The SQLite database is created locally at `backend/banking.db` when the backend starts.

## Environment variables

| Variable | Description |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini API key used by the chatbot |

Never commit your real `.env` file or expose API keys in source code, screenshots, logs, or issue reports.

## Demo and security limitations

- This project uses a demo authentication mechanism. The frontend stores the returned user ID and sends it in the `X-User-ID` header; this is not secure authentication and can be spoofed.
- The current demo password functions store and compare password values directly. Passwords are **not securely hashed** in this version.
- There are no production-grade sessions, access tokens, rate limits, audit controls, or bank integrations.
- The chatbot is intended to answer questions from retrieved account context and is read-only; it does not execute banking transactions.
- Use dummy data only. Do not deploy this version as a real financial service.

## License

No license has been specified yet. All rights are reserved unless a license is added to this repository.
