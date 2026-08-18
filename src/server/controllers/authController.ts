import { Request, Response } from "express";
import crypto from "crypto";
const pool = require("../services/db");

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export async function register(req: Request, res: Response): Promise<void> {
  const { username, email, password, guestUserId } = req.body;

  if (!username || !password) {
    res.status(400).json({ error: "Username and password are required" });
    return;
  }

  let connection;
  try {
    connection = await pool.getConnection();
    
    // Check if username already exists
    const [existingUsers]: any = await connection.query(
      "SELECT id FROM users WHERE username = ? OR (email IS NOT NULL AND email = ?)",
      [username, email || null]
    );

    if (existingUsers.length > 0) {
      res.status(400).json({ error: "Username or email already exists" });
      return;
    }

    const hashedPassword = hashPassword(password);
    const [result]: any = await connection.query(
      "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
      [username, email || null, hashedPassword]
    );

    const newUserId = result.insertId;

    // Migrate chats from guest user to newly registered user
    if (guestUserId) {
      await connection.query(
        "UPDATE chats SET user_id = ? WHERE user_id = ?",
        [newUserId, guestUserId]
      );
      
      // Clean up the guest user from database
      await connection.query(
        "DELETE FROM users WHERE id = ? AND username LIKE 'guest_%'",
        [guestUserId]
      );
    }

    res.status(201).json({
      message: "User registered successfully",
      user: {
        id: newUserId,
        username,
        email
      }
    });
  } catch (error: any) {
    console.error("Registration error:", error);
    res.status(500).json({ error: error.message || "Failed to register user" });
  } finally {
    if (connection) connection.release();
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  const { username, password } = req.body;

  if (!username || !password) {
    res.status(400).json({ error: "Username and password are required" });
    return;
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [users]: any = await connection.query(
      "SELECT id, username, email, password FROM users WHERE username = ? OR email = ?",
      [username, username]
    );

    if (users.length === 0) {
      res.status(401).json({ error: "Invalid username or password" });
      return;
    }

    const user = users[0];
    const hashedPassword = hashPassword(password);

    if (user.password !== hashedPassword) {
      res.status(401).json({ error: "Invalid username or password" });
      return;
    }

    // Update last active
    await connection.query(
      "UPDATE users SET last_active = NOW() WHERE id = ?",
      [user.id]
    );

    res.json({
      message: "Login successful",
      user: {
        id: user.id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error: any) {
    console.error("Login error:", error);
    res.status(500).json({ error: error.message || "Failed to log in" });
  } finally {
    if (connection) connection.release();
  }
}

export async function getOrCreateGuest(req: Request, res: Response): Promise<void> {
  const { guestUuid } = req.body;

  if (!guestUuid) {
    res.status(400).json({ error: "guestUuid is required" });
    return;
  }

  const guestUsername = `guest_${guestUuid}`.substring(0, 45);
  const dummyPassword = hashPassword(`guest_secret_${guestUuid}`);

  let connection;
  try {
    connection = await pool.getConnection();
    const [existing]: any = await connection.query(
      "SELECT id, username FROM users WHERE username = ?",
      [guestUsername]
    );

    if (existing.length > 0) {
      res.json({
        message: "Guest session resumed",
        user: {
          id: existing[0].id,
          username: existing[0].username,
          isGuest: true
        }
      });
      return;
    }

    const [result]: any = await connection.query(
      "INSERT INTO users (username, password) VALUES (?, ?)",
      [guestUsername, dummyPassword]
    );

    res.status(201).json({
      message: "Guest session initialized",
      user: {
        id: result.insertId,
        username: guestUsername,
        isGuest: true
      }
    });
  } catch (error: any) {
    console.error("Guest auth error:", error);
    res.status(500).json({ error: error.message || "Failed to initialize guest" });
  } finally {
    if (connection) connection.release();
  }
}
