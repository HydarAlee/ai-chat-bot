import { Request, Response, NextFunction } from "express";
const pool = require("../services/db");

export async function getOrCreateChat(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { chatId, userId, title } = req.body;
    if (chatId) {
      return next();
    }

    if (!userId) {
      res.status(400).json({ error: "userId is required to start a chat" });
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
        res.status(401).json({ error: "User session invalid or expired. Please sign in again." });
        return;
      }

      const chatTitle = title || "New Chat";
      const [result]: any = await connection.query(
        "INSERT INTO chats (title, user_id) VALUES (?, ?)",
        [chatTitle, userId]
      );
      
      req.body = { ...req.body, chatId: result.insertId, isNew: true };
      next();
    } finally {
      if (connection) connection.release();
    }
  } catch (error) {
    console.error("Error in getOrCreateChat middleware:", error);
    next(error);
  }
}