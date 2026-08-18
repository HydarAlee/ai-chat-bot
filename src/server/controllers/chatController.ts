import { Request, Response } from "express";
import { queryGames } from "../services/chromaService";
import { getLLMCompletion, LLMMessage } from "../services/llmService";
const pool = require("../services/db");

export async function handleChat(req: Request, res: Response): Promise<void> {
  const { message, chatId, model, userId } = req.body;
  
  if (!message) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  if (!chatId) {
    res.status(400).json({ error: "chatId is required" });
    return;
  }

  let connection;
  try {
    connection = await pool.getConnection();

    // 1. Fetch conversation history for this chat
    const [history]: any = await connection.query(
      "SELECT query, response FROM conversations WHERE chat_id = ? AND deleted_at IS NULL ORDER BY created_at ASC",
      [chatId]
    );

    // 2. Perform RAG query
    const userMsgLower = (message || "").toLowerCase();
    const isAskingForInstructions =
      userMsgLower.includes("how to play") ||
      userMsgLower.includes("instruction") ||
      userMsgLower.includes("rule") ||
      userMsgLower.includes("control") ||
      userMsgLower.includes("walkthrough") ||
      userMsgLower.includes("guide");

    const relevantGames = await queryGames(message, 3);
    const formattedGames = relevantGames
      .map((game: any) => {
        let gameStr = `- **${game.title}** (Genres: ${game.genres.join(", ")})\n  Description: ${
          game.description
            ? game.description.substring(0, 160) +
              (game.description.length > 160 ? "..." : "")
            : "No description available."
        }`;
        if (isAskingForInstructions && game.instructions) {
          gameStr += `\n  Instructions: ${game.instructions}`;
        }
        return gameStr;
      })
      .join("\n\n");

    const systemPrompt = `This is a gaming platform app where users can play free games. Here is the relevant game information based on the user's query:\n\n${formattedGames}\n\nAnswer the user's query and suggest any matching games from the list above. Keep your response helpful but concise.`;

    // 3. Build messages array for LLM (maintaining chat session context)
    const messages: LLMMessage[] = [{ role: "system", content: systemPrompt }];

    // Add conversation history
    for (const row of history) {
      messages.push({ role: "user", content: row.query });
      messages.push({ role: "assistant", content: row.response });
    }

    // Add current query
    messages.push({ role: "user", content: message });

    // 4. Query LLM
    const selectedModel = model || "llama-3.1-8b-instant";
    const reply = await getLLMCompletion(messages, selectedModel);

    // 5. Save the conversation
    await connection.query(
      "INSERT INTO conversations (query, response, chat_id) VALUES (?, ?, ?)",
      [message, reply, chatId]
    );

    // 6. If it's a new chat, auto-update the title using the first user query
    const [chatRows]: any = await connection.query(
      "SELECT title FROM chats WHERE id = ?",
      [chatId]
    );
    if (chatRows.length > 0 && (chatRows[0].title === "New Chat" || !chatRows[0].title)) {
      const autoTitle = message.length > 30 ? message.substring(0, 27) + "..." : message;
      await connection.query(
        "UPDATE chats SET title = ? WHERE id = ?",
        [autoTitle, chatId]
      );
    }

    res.json({ reply, chatId });
  } catch (error: any) {
    console.error("Chat controller error:", error);
    res.status(500).json({ error: error.message || "AI is sleeping, try again!" });
  } finally {
    if (connection) connection.release();
  }
}

export async function getUserChats(req: Request, res: Response): Promise<void> {
  const { userId } = req.query;

  if (!userId) {
    res.status(400).json({ error: "userId is required" });
    return;
  }

  let connection;
  try {
    connection = await pool.getConnection();

    // Check if user exists
    const [userRows]: any = await connection.query(
      "SELECT id FROM users WHERE id = ?",
      [userId]
    );
    if (userRows.length === 0) {
      res.status(401).json({ error: "User session invalid or expired" });
      return;
    }

    const [chats]: any = await connection.query(
      "SELECT id, title, created_at, updated_at FROM chats WHERE user_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC",
      [userId]
    );
    res.json({ chats });
  } catch (error: any) {
    console.error("Error fetching chats:", error);
    res.status(500).json({ error: error.message || "Failed to fetch chats" });
  } finally {
    if (connection) connection.release();
  }
}

export async function getChatMessages(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  let connection;
  try {
    connection = await pool.getConnection();
    const [messages]: any = await connection.query(
      "SELECT id, query, response, created_at FROM conversations WHERE chat_id = ? AND deleted_at IS NULL ORDER BY created_at ASC",
      [id]
    );
    res.json({ messages });
  } catch (error: any) {
    console.error("Error fetching messages:", error);
    res.status(500).json({ error: error.message || "Failed to fetch messages" });
  } finally {
    if (connection) connection.release();
  }
}

export async function deleteChat(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  let connection;
  try {
    connection = await pool.getConnection();
    
    // Soft delete the chat and its conversations
    await connection.query(
      "UPDATE chats SET deleted_at = NOW() WHERE id = ?",
      [id]
    );
    await connection.query(
      "UPDATE conversations SET deleted_at = NOW() WHERE chat_id = ?",
      [id]
    );

    res.json({ message: "Chat deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting chat:", error);
    res.status(500).json({ error: error.message || "Failed to delete chat" });
  } finally {
    if (connection) connection.release();
  }
}
