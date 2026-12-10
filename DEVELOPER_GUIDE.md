# Aura Wealth - Full Project Architecture & Developer Guide

This document provides a comprehensive, inch-by-inch breakdown of the Aura Wealth project. It covers the exact technologies used, the core application workflows, the AI/LLM integrations, and a detailed explanation of every single file in the codebase.

---

## 1. High-Level Technology Stack

### Frontend (Client-Side)
*   **React.js (Vite):** The core UI framework. Vite is used for lightning-fast bundling and Hot Module Replacement (HMR).
*   **React Router DOM:** Handles client-side navigation (SPA) without reloading the page.
*   **Axios:** HTTP client for communicating with the backend API. It includes interceptors for auto-logout on token expiration.
*   **Recharts:** A composable charting library used for the dynamic Pie and Line charts in the Dashboard.
*   **Lucide-React:** An open-source icon library used for crisp, scalable vector icons across the app.
*   **Vanilla CSS:** Used for bespoke, premium styling (glassmorphism, gradients, micro-animations) without relying on heavy UI frameworks like Tailwind or Bootstrap.

### Backend (Server-Side)
*   **FastAPI:** A modern, high-performance web framework for building REST APIs with Python 3.7+ based on standard Python type hints.
*   **Uvicorn:** The lightning-fast ASGI server that runs the FastAPI application.
*   **SQLAlchemy:** The Python SQL toolkit and Object Relational Mapper (ORM) used to interact with the database using Python classes.
*   **SQLite:** A C-language library that implements a small, fast, self-contained, high-reliability SQL database engine (used via the `finance.db` file).
*   **Pydantic:** Data validation and settings management using Python type annotations.
*   **Passlib & Bcrypt:** Used for hashing passwords securely before storing them in the database.
*   **Python-JOSE (JWT):** Used for creating and verifying JSON Web Tokens for stateless, secure authentication.

### Artificial Intelligence & Machine Learning
*   **g4f (GPT4Free):** This is the core engine for the AI chatbot and financial insights. **Crucially, it requires NO API KEY.** It works by reverse-engineering the APIs of free AI providers (like Bing/Copilot, You.com, and other OpenAI proxies) to grant you access to **GPT-4 and GPT-3.5 models completely free of charge.**
*   **nest-asyncio:** Used to allow the `g4f` asynchronous event loops to run smoothly within FastAPI's own asynchronous environment without blocking.
*   **Scikit-Learn (Pickle):** A trained Machine Learning model (`investment_model.pkl`) is loaded to predict investment recommendations based on a user's age, income, and goals.
*   **YFinance (Yahoo Finance API):** Used in the ML engine to fetch real-time market data (current prices, % changes) for recommended investment instruments.

---

## 2. Core Workflow (The "Very Main" Data Flow)

The application follows a standard Client-Server architecture with AI augmentation:

1.  **Authentication Flow:**
    *   User enters credentials in `Auth.jsx`.
    *   React sends a POST request via Axios to `/auth/login` (or `/auth/register`).
    *   FastAPI hashes the password, checks the SQLite DB, and generates a JWT.
    *   React stores the JWT in `localStorage` and redirects to the Dashboard.
2.  **Data Management (e.g., Adding a Transaction):**
    *   User fills out the form in `Tracker.jsx`.
    *   React sends a POST request with the JWT in the `Authorization` header to `/transactions/`.
    *   FastAPI (`auth.py`) intercepts the request, decodes the JWT, and extracts the user ID.
    *   FastAPI (`crud.py`) inserts the transaction into the SQLite database.
    *   React receives a success response, re-fetches the data, and updates the UI instantly.
3.  **AI Insights Generation:**
    *   When the Dashboard loads, it calls `/ai/spending-analysis` and `/ai/risk-analysis`.
    *   FastAPI queries the user's transaction history and profile details from the DB.
    *   FastAPI passes this data to `ai_engine.py`.
    *   `ai_engine.py` constructs a "System Prompt" (e.g., *"You are Finman..."*) and injects the user's financial data.
    *   `g4f` connects to a free external AI provider, generates a tailored insight using a GPT model, and returns the text string.
    *   FastAPI sends the string back to React, which displays it in the premium frosted-glass UI blocks.

---

## 3. Inch-by-Inch File Breakdown

### Backend Files

#### `main.py`
This is the entry point of the backend application.
*   **Purpose:** Initializes the FastAPI app, sets up CORS (Cross-Origin Resource Sharing), and defines every single API route (endpoints like `/auth/login`, `/transactions/`, `/ai/chat`).
*   **Working:** It imports functions from all other files. When a request hits an endpoint (e.g., `@app.get("/users/details")`), it uses Dependency Injection (`Depends`) to verify the JWT token via `auth.py`, gets the database session, and calls the appropriate function in `crud.py` or `ai_engine.py`.

#### `database.py`
*   **Purpose:** Establishes the connection to the SQLite database.
*   **Working:** Uses SQLAlchemy's `create_engine` to connect to `finance.db`. It defines the `SessionLocal` class which represents a database transaction, and a `Base` class which all database models will inherit from. It also provides the `get_db()` dependency used in `main.py` to open and close database connections per request.

#### `models.py`
*   **Purpose:** Defines the exact structure of the database tables.
*   **Working:** Contains SQLAlchemy classes (`User`, `UserDetail`, `Transaction`, `Goal`). These classes map directly to SQL tables. For example, the `Transaction` class defines columns like `id`, `amount`, `category`, and a Foreign Key `user_id` that links back to the `User` table.

#### `schemas.py`
*   **Purpose:** Defines the structure of the data flowing *in and out* of the API.
*   **Working:** Uses Pydantic to create classes (e.g., `TransactionCreate`, `UserResponse`). When a user sends JSON to create a transaction, FastAPI uses `schemas.TransactionCreate` to automatically validate that `amount` is a number and `type` is a string *before* the code in `main.py` even runs.

#### `auth.py`
*   **Purpose:** Handles all security, password hashing, and JWT token management.
*   **Working:** Uses `passlib` to hash passwords during registration and verify them during login. It contains the `create_access_token` function which creates a JWT signed with a `SECRET_KEY` (loaded from environment variables). It also contains the `get_current_user` dependency, which intercepts API requests, reads the JWT, verifies the signature, and returns the currently logged-in user object.

#### `crud.py`
*   **Purpose:** (Create, Read, Update, Delete) — Handles all direct database queries.
*   **Working:** Contains functions like `create_transaction` or `get_goals`. These functions take the validated data from `schemas.py` and the database session from `database.py`, write the SQL queries using SQLAlchemy's ORM syntax, and commit the changes to `finance.db`.

#### `ai_engine.py`
*   **Purpose:** The brain for conversational AI and textual insights.
*   **Working:** Integrates the `g4f` library. It contains functions like `process_chat`, `analyze_spending`, and `generate_budget`. For chat and complex insights, it takes user data from `crud.py`, formats it into a highly specific prompt, and sends it to the free GPT models via `g4f.ChatCompletion.create()`.

#### `ml.py`
*   **Purpose:** The brain for numerical, data-driven investment recommendations.
*   **Working:** Loads a pre-trained scikit-learn model (`investment_model.pkl`). It takes the user's age, income, and goals, formats them into a Pandas DataFrame, and runs `.predict()` to recommend specific assets (like Mutual Funds or PPF). It also imports `yfinance` to scrape real-time market data (e.g., current Nifty 50 prices) for the recommended assets.

---

### Frontend Files (React/Vite)

#### `main.jsx` & `index.html`
*   **Purpose:** The entry points of the web application.
*   **Working:** `index.html` is the only HTML file sent to the browser. `main.jsx` targets the `<div id="root">` in that HTML and injects the entire React application into it. It also wraps the app in `BrowserRouter` to enable client-side routing.

#### `App.jsx`
*   **Purpose:** The main layout and routing hub.
*   **Working:** It renders the global Sidebar (containing the custom `Logo.jsx` and navigation links). It uses React Router (`<Routes>`) to determine which component to display in the main content area based on the URL (e.g., if URL is `/tracker`, render the `<Tracker />` component). It also contains global Axios interceptors to log the user out if their token expires (HTTP 401).

#### `Auth.jsx`
*   **Purpose:** Handles Login, Registration, and Password Resets.
*   **Working:** A sleek, orange-themed form. It maintains state for `email` and `password`. On submit, it posts to the backend. If successful, it receives the JWT, saves it to `localStorage`, and triggers a state update in `App.jsx` to mark the user as authenticated, granting them access to the dashboard.

#### `Dashboard.jsx`
*   **Purpose:** The main overview page.
*   **Working:** When it mounts (`useEffect`), it fetches user details, transactions, goals, and AI insights simultaneously. It calculates the total income, expenses, and savings dynamically. It uses `Recharts` to draw the interactive Pie Chart (Expense Breakdown) and Line Chart (6-month history). It also displays the text generated by `ai_engine.py` in the "Spending Analysis" and "Risk Analysis" blocks.

#### `Tracker.jsx`
*   **Purpose:** The transaction ledger.
*   **Working:** Allows users to add new income, expense, or savings records. It manages a form state, sends POST requests to the backend, and then re-fetches the transaction list to update the table below the form in real-time.

#### `Goals.jsx`
*   **Purpose:** To manage and track savings goals.
*   **Working:** Users can create goals (e.g., "Buy a Car", target: $10,000). The component calculates how much money the user has saved in total (by summing "savings" transactions) and divides it among the goals. It renders visual progress bars and dynamically calculates how many months it will take to reach the goal based on current monthly savings rates.

#### `Recommendations.jsx` (AI Insights)
*   **Purpose:** A dedicated hub for AI-driven financial advice and ML predictions.
*   **Working:** It features the AI Budget Generator (which takes an income and splits it 50/30/20) and the Investment Recommender. When a user selects a goal, it hits the `/recommendations/` backend endpoint, which triggers `ml.py`. It then renders the recommended investment vehicles, complete with real-time stock/market data fetched via Yahoo Finance.

#### `AIAdvisor.jsx` & `AIChat.jsx`
*   **Purpose:** The interactive chat interface.
*   **Working:** Renders a messaging UI similar to ChatGPT. When the user types a message, it is appended to the local state. An API call is sent to `/ai/chat`. The backend's `ai_engine.py` processes the prompt alongside the user's financial context using the free `g4f` LLM, and the response is streamed back into the chat window.

#### `components/Logo.jsx`
*   **Purpose:** A bespoke, SVG-based branding component.
*   **Working:** A custom-designed SVG (Scalable Vector Graphic) featuring a two-tone emerald diamond overlaid with a golden growth trend-line and a subtle glowing aura. It is highly optimized and accepts a `size` prop to scale perfectly in the sidebar, the auth screen, and the browser favicon.

#### `index.css`
*   **Purpose:** The global stylesheet.
*   **Working:** Contains all the custom CSS variables (colors, spacing), the complex glassmorphism effects (e.g., `backdrop-filter: blur()`), keyframe animations (like `fadeIn` and `slideUp`), and all the layout definitions that give Aura Wealth its premium, modern aesthetic without relying on external CSS frameworks.
