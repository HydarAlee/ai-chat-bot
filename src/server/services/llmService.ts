import dotenv from "dotenv";
dotenv.config();

const GROQ_KEY = process.env.PIF_KEY || process.env.GROQ_KEY;

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function getLLMCompletion(
  messages: LLMMessage[],
  model: string = "llama-3.1-8b-instant",
): Promise<string> {
  if (!GROQ_KEY) {
    console.warn("GROQ_KEY/PIF_KEY is not defined in environment variables.");
  }

  // Map requested model names if needed, or send exactly as received.
  // Standard Groq models or custom model paths can be passed directly.
  console.log(`Sending query to Groq with model: ${model}`);

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GROQ_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.7,
          // max_completion_tokens: 2048,
           max_tokens: 2048,
          top_p: 1,
          stream: false,
          stop: null,
        }),
      },
    );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Groq API returned error: ${response.status} - ${errorText}`,
    );
  }

  const data = await response.json();
  if (data.choices && data.choices[0] && data.choices[0].message) {
    return data.choices[0].message.content;
  }
  throw new Error("Unexpected response structure from Groq API");
}
