const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
dotenv.config();

// Create a connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  user: process.env.DB_USER_NAME || "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

(async () => {
  try {
    const connection = await pool.getConnection();
    console.log("✅ MySQL connected successfully!");

    // Drop the wrong foreign key constraint if it exists on 'id' and create the correct one on 'chat_id'
    try {
      const dbName = process.env.DB_NAME || "ai_chat_bot";
      const [constraints]: any = await connection.query(`
        SELECT CONSTRAINT_NAME 
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'conversations' AND COLUMN_NAME = 'id' AND REFERENCED_TABLE_NAME = 'chats'
      `, [dbName]);

      if (constraints.length > 0) {
        console.log("⚠️ Found incorrect foreign key constraint on conversations(id). Dropping and fixing it...");
        for (const row of constraints) {
          try {
            await connection.query(`ALTER TABLE conversations DROP FOREIGN KEY ${row.CONSTRAINT_NAME}`);
          } catch (err: any) {
            console.error(`Failed to drop constraint ${row.CONSTRAINT_NAME}:`, err.message);
          }
        }
        
        // Add the correct constraint on 'chat_id'
        await connection.query(`
          ALTER TABLE conversations 
          ADD CONSTRAINT fk_conversations_chats 
          FOREIGN KEY (chat_id) REFERENCES chats (id)
        `);
        console.log("✅ Correct foreign key constraint on conversations(chat_id) created.");
      }
    } catch (err: any) {
      console.warn("⚠️ Note: Could not automatically migrate foreign key constraint:", err.message);
    }

    // Ensure chats table exists
    await connection.query(`
      CREATE TABLE IF NOT EXISTS chats (
        id INT NOT NULL AUTO_INCREMENT,
        title VARCHAR(45) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        deleted_at DATETIME DEFAULT NULL,
        user_id INT NOT NULL,
        guest_id VARCHAR(255) DEFAULT NULL,
        PRIMARY KEY (id),
        UNIQUE KEY id_UNIQUE (id),
        KEY user_id (user_id),
        CONSTRAINT chats_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("✅ Table 'chats' initialized.");

    // Ensure conversations table exists
    await connection.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id INT NOT NULL AUTO_INCREMENT,
        query TEXT NOT NULL,
        response MEDIUMTEXT NOT NULL,
        chat_id INT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        deleted_at DATETIME DEFAULT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY id_UNIQUE (id),
        CONSTRAINT chat_id FOREIGN KEY (chat_id) REFERENCES chats (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("✅ Table 'conversations' initialized.");

    connection.release();
  } catch (error: any) {
    console.error("❌ MySQL initialization/connection failed:", error.message);
    process.exit(1);
  }
})();

module.exports = pool;
