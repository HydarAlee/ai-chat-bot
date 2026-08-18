# AI Chatbot - Game Assistant

A gaming platform assistant built with Express, React (SSR), and ChromaDB to recommend games and provide walkthroughs dynamically using semantic vector search.

## Features
- **Semantic Game Search**: Queries ChromaDB vector database using natural language to retrieve context-relevant games.
- **Token-Optimized RAG**: Intelligently structures LLM prompts using a compact layout. It automatically strips out detailed instructions and rules unless the user specifically asks how to play, conserving token limits.
- **Server-Side Rendering (SSR)**: Renders the React frontend from the Express backend on initial load.
- **Seamless Guest Migration**: Automatic transition of chat histories from guest session accounts to newly registered accounts during signup, preserving user conversation context while cleaning up temporary guest database rows.
- **Full-Screen Responsive UI**: A premium dark-mode interface featuring glassmorphic effects, full-width chat canvas layout, and custom scrollbar animations.

## Tech Stack
- **Frontend**: React 19, Vanilla CSS
- **Backend**: Express, TypeScript, ts-node
- **Database**: MySQL (for users/chats/conversations) & ChromaDB (running via Docker for game embeddings)
- **Embeddings**: `@chroma-core/default-embed` (ONNX Transformers model runner)
- **LLM API**: Groq Chat Completions

---

## Prerequisites
Before running the application, make sure you have the following installed:
1. **Node.js** (v18 or higher recommended)
2. **MySQL Database**
3. **Docker** (to run ChromaDB)

---

## Installation & Setup

### 1. Setup ChromaDB Vector DB
Start the ChromaDB Docker container, exposing port `8000`:
```bash
docker run -d -p 8000:8000 --name chromadb-game-bot chromadb/chroma:latest
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory based on `.envDevelopment` or configure the following keys:
```env
DB_HOST=127.0.0.1
DB_USER_NAME=root
DB_PASSWORD=your_mysql_password
DB_NAME=ai_chat_bot
GROQ_API_KEY=your_groq_api_key
```

### 3. Install Project Dependencies
Run the installation in the project root:
```cmd
npm install
```

---

## Running the Application

### Development Mode
Runs Webpack watcher and nodemon concurrently to pick up changes in both client and server files:
```cmd
npm run dev
```

### Production Build & Run
To compile assets and start the application in production mode:
1. **Build client assets**:
   ```cmd
   npm run build
   ```
2. **Start the Express server**:
   ```cmd
   npm run start
   ```

The application will be accessible at: `http://localhost:3000`

---

## System Details
- **Seeding**: On backend startup, the server automatically reads `ai-chatbot-data.json` and seeds the collection `games_collection` in ChromaDB if it is empty.
- **Vector Embeddings**: Uses the local `@chroma-core/default-embed` module to compute text embeddings on the client machine using a lightweight Transformer pipeline.
- **Context Injection**: Uses vector distances to pick the 3 most relevant games and injects them into the system prompt before querying Groq's model.
- **Database Schema Auto-Init**: On initialization, the app validates and creates MySQL tables (`users`, `chats`, `conversations`) and configures key foreign constraint corrections. The full database schema is available in `public/files/ai_chat_bot.sql`.

