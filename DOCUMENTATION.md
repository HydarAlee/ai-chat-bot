# AI Chatbot - Game Assistant Documentation

Welcome to the complete technical documentation for the AI Chatbot Game Assistant application. This document details the application's architecture, database schemas, frontend structure, server details, guest migration flow, and RAG integration.

---

## 1. System Architecture

The application is structured as a full-stack Node.js project utilizing Express, React, MySQL, and ChromaDB.

```mermaid
graph TD
    Client[React Frontend App] <-->|HTTP / APIs| Server[Express Web Server & SSR]
    Server <-->|SQL Queries| MySQL[(MySQL Metadata DB)]
    Server <-->|Semantic Search| ChromaDB[(ChromaDB Vector Store)]
    Server -->|Groq API| LLM[Groq LLM Service]
```

### Components:
1. **Frontend (Client)**: A React application built with TypeScript and Vanilla CSS. It provides sidebar chat history navigation, customizable model selection, instant gaming suggestions, and real-time response layouts.
2. **Backend (Server)**: An Express server configured to perform Server-Side Rendering (SSR) of the React app on initial requests. It exposes REST API endpoints for user authentication, chat session management, and the chat conversation pipeline.
3. **Database (MySQL)**: Holds persistent metadata including registered users, temporary guest user profiles, chat session states, and message history logs.
4. **Vector Store (ChromaDB)**: Stores indexed game records (`games_collection`) with pre-calculated semantic embeddings computed using `@chroma-core/default-embed` to power semantic retrieval.

---

## 2. Directory Structure

```text
c:\work\ai-chatbot\
├── dist/                     # Webpack compiled frontend client bundles
├── public/
│   ├── style.css             # Unified dark glassmorphism stylesheet & custom scrollbar styles
│   └── images/               # App image assets (e.g. AI Avatar)
├── src/
│   ├── client/
│   │   ├── App.tsx           # React entry point, auth modals, chat canvas logic
│   │   └── client.tsx        # Hydration script for client-side React
│   └── server/
│       ├── controllers/
│       │   ├── authController.ts  # Handles Registration, Login, and Guest Sessions
│       │   └── chatController.ts  # Handles Chat RAG pipeline, deletion, and fetching chats
│       ├── middlewares/
│       │   └── chatMiddleware.ts  # Intercepts chat posts to auto-create sessions
│       ├── services/
│       │   ├── db.ts              # Pools MySQL connections & auto-creates schemas on startup
│       │   ├── chromaService.ts   # Connects, indexes, and queries vector ChromaDB
│       │   └── llmService.ts      # Wraps Groq API completion requests
│       └── server.tsx             # Express bootloader and Server-Side Rendering (SSR) template
├── package.json
└── tsconfig.json
```

---

## 3. Database Schema (MySQL)

On startup, [`src/server/services/db.ts`](file:///c:/work/ai-chatbot/src/server/services/db.ts) automatically initializes the database tables. The complete database schema definition is also available in [`public/files/ai_chat_bot.sql`](file:///c:/work/ai-chatbot/public/files/ai_chat_bot.sql).

### 1. `users` Table
Stores registered credentials alongside dynamically-generated guest sessions.
- `id` (INT, Primary Key, Auto Increment)
- `username` (VARCHAR(45), Unique)
- `email` (VARCHAR(255), Nullable)
- `password` (VARCHAR(255))
- `created_at` (DATETIME, Default: CURRENT_TIMESTAMP)
- `last_active` (DATETIME, Nullable)

### 2. `chats` Table
Holds the conversation sessions.
- `id` (INT, Primary Key, Auto Increment)
- `title` (VARCHAR(45), Default: "New Chat")
- `user_id` (INT, Foreign Key referencing `users(id)`)
- `created_at` (DATETIME)
- `updated_at` (DATETIME)
- `deleted_at` (DATETIME, Nullable for soft deletes)

### 3. `conversations` Table
Maintains message bubbles containing queries and responses.
- `id` (INT, Primary Key, Auto Increment)
- `chat_id` (INT, Foreign Key referencing `chats(id)`)
- `query` (TEXT)
- `response` (MEDIUMTEXT)
- `created_at` (DATETIME)
- `deleted_at` (DATETIME, Nullable for soft deletes)

---

## 4. Key Workflows & Pipelines

### 4.1 Guest Session and Registration Migration Flow
To ensure zero friction for new players, the application provides instant access via guest accounts which can later be upgraded.

1. **Guest Initialization**:
   - When a visitor enters the site without local credentials, the client generates a unique UUID.
   - The backend `/api/auth/guest` endpoint inserts a temporary record `guest_[UUID]` in `users`.
   - The user can start creating chats and conversing right away.

2. **Transition on Signup**:
   - When the user decides to sign up/register, the client forwards `guestUserId` alongside the username, email, and password to `/api/auth/register`.
   - The backend creates the new registered user.
   - Using a database transaction query, the backend rewrites all chats matching the guest user ID to the new registered user:
     ```sql
     UPDATE chats SET user_id = [NEW_USER_ID] WHERE user_id = [GUEST_USER_ID];
     ```
   - The obsolete guest user row is deleted.
   - The client receives the registered profile and keeps the current chat session active, preserving continuity.

### 4.2 Semantic RAG Search Pipeline
When a message is sent to `/api/chat`:
1. The backend performs semantic search in ChromaDB using `@chroma-core/default-embed`.
2. It fetches the top 3 most relevant games.
3. If the query asks for game instructions, rules, or controls, instructions are included in the contextual system prompt; otherwise, they are omitted to optimize payload weight and tokens.
4. The conversational history associated with the chat is queried and formatted sequentially.
5. The combined history and contextual prompt are dispatched to Groq API.
6. The AI response is persisted to `conversations` and returned to the client.

---

## 5. UI Customization & Layout
- **Full Screen Mode**: The CSS container (`.app-container`) spans `100vw`/`100vh` and hides outer scrollable containers. The main content card (`.chat-card`) takes up `100%` width and height without gaps.
- **Glassmorphic Theme**: Relies on a translucent background color (`var(--bg-glass)`) overlayed on radial gradients, blended via `backdrop-filter: blur(20px)`.
- **Sleek Scrolls**: Custom WebKit and Firefox scrollbars styled with narrow gutters (`6px` width) and translucent violet indicators (`rgba(139, 92, 246, 0.2)` transitioning to `0.5` on hover).
