import express from "express";
import { renderToString } from "react-dom/server";
import React from "react";
import App from "../client/App";
import path from "path";
import { initializeChroma } from "./services/chromaService";
import apiRoutes from "./routes/apiRoutes";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.use(express.json());

// Serve webpack bundle statically
app.use(express.static(path.join(__dirname, "..", "..", "dist")));

// Serve public static assets (images, style.css, data files, etc.)
app.use(express.static(path.join(__dirname, "..", "..", "public")));

// Mount API routes
app.use("/api", apiRoutes);

// Initialize ChromaDB
initializeChroma();

// Wildcard handler for SSR page loads
app.use((req, res) => {
  const content = renderToString(<App />);
  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>AI Chat Assistant</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
      <link rel="stylesheet" href="/style.css">
    </head>
    <body>
      <div id="root">${content}</div>
      <script src="/client.js"></script>
    </body>
    </html>
  `;
  res.send(html);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SSR App is running on port ${PORT}`);
});
