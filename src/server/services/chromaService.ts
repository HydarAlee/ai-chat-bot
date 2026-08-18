import { ChromaClient } from "chromadb";
import { DefaultEmbeddingFunction } from "@chroma-core/default-embed";
import fs from "fs";
import path from "path";

const client = new ChromaClient({ host: "localhost", port: 8000 });
const embedder = new DefaultEmbeddingFunction();

let collection: any = null;

export async function initializeChroma() {
  try {
    collection = await client.getOrCreateCollection({
      name: "games_collection",
      embeddingFunction: embedder,
    });

    const count = await collection.count();
    console.log(`ChromaDB: games_collection currently has ${count} records.`);

    if (count === 0) {
      console.log("ChromaDB: Seeding games data into collection...");
      const gamesDataPath = path.join(__dirname, "..", "..", "..", "public", "files", "ai-chatbot-data.json");
      if (!fs.existsSync(gamesDataPath)) {
        console.error(`ChromaDB Error: ai-chatbot-data.json not found at ${gamesDataPath}`);
        return;
      }

      const gamesData = JSON.parse(fs.readFileSync(gamesDataPath, "utf-8"));
      const ids: string[] = [];
      const documents: string[] = [];
      const metadatas: any[] = [];

      gamesData.forEach((game: any) => {
        const id = String(game.id !== undefined && game.id !== null ? game.id : Math.random().toString(36).substring(7));
        const genres = Array.isArray(game.genres) ? game.genres.join(", ") : String(game.genres || "");
        const docText = `Title: ${game.title}\nGenres: ${genres}\nDescription: ${game.description || ""}\nInstructions: ${game.instructions || ""}`;
        
        ids.push(id);
        documents.push(docText);
        metadatas.push({
          id: id,
          title: game.title,
          genres: genres,
          description: game.description || "",
          instructions: game.instructions || "",
          orientation: game.orientation || "",
          mob_web_compatible: game.mob_web_compatible !== undefined ? String(game.mob_web_compatible) : "",
          recommended: game.recommended !== undefined ? String(game.recommended) : "",
        });
      });

      // Add to collection
      await collection.add({
        ids,
        documents,
        metadatas,
      });

      console.log(`ChromaDB: Successfully indexed ${ids.length} games.`);
    }
  } catch (error) {
    console.error("ChromaDB Initialization Error:", error);
  }
}

export async function queryGames(queryText: string, nResults: number = 3) {
  if (!collection) {
    console.warn("ChromaDB: Collection not initialized. Initializing now...");
    await initializeChroma();
  }

  try {
    const results = await collection.query({
      queryTexts: [queryText],
      nResults: nResults,
    });
    
    // Format the results back to a list of game objects
    if (results && results.metadatas && results.metadatas[0]) {
      return results.metadatas[0].map((meta: any, index: number) => ({
        id: meta.id,
        title: meta.title,
        genres: meta.genres ? meta.genres.split(", ") : [],
        description: meta.description,
        instructions: meta.instructions,
        orientation: meta.orientation,
        mob_web_compatible: meta.mob_web_compatible === "true",
        recommended: meta.recommended === "true",
        distance: results.distances ? results.distances[0][index] : null,
      }));
    }
    return [];
  } catch (error) {
    console.error("ChromaDB Query Error:", error);
    return [];
  }
}
