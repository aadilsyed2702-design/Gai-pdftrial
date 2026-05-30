import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase body parser limits for handling files and images
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Lazy initializer for Google GenAI client to prevent startup crashes when key is missing
let aiClient: GoogleGenAI | null = null;

function getGenAI(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// -------------------------------------------------------------
// AI API Endpoints (Express Proxy Routes for Gemini SDK)
// -------------------------------------------------------------

// API Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Summarize Document Endpoint
app.post("/api/gemini/summarize", async (req, res) => {
  try {
    const { text, type, length = "medium" } = req.body;
    if (!text || typeof text !== "string") {
      res.status(400).json({ error: "Missing or invalid document text for summarization." });
      return;
    }

    const ai = getGenAI();
    let promptPrefix = "Summarize the following document text.";
    if (type === "study_guide") {
      promptPrefix = "Create a detailed, beautifully structured Study Guide from this document text. Include key terms, definitions, a core summary, and 5 interactive review questions with explanations.";
    } else if (type === "key_points") {
      promptPrefix = "Extract the key points and high-level takeaways from this document text as a clean, bulleted list. Rank them by importance.";
    } else if (type === "notes") {
      promptPrefix = "Analyze the following document and generate clean, structured lecture/business notes organized by logical topics.";
    } else if (type === "translate") {
      const targetLanguage = req.body.language || "Spanish";
      promptPrefix = `Translate the following document text accurately into ${targetLanguage}, preserving professional formatting and technical terminology.`;
    }

    const prompt = `${promptPrefix}\n\nDocument Length limit: ${length}\n\nDocument Content:\n${text}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are DocForge AI, an expert document analyst and technical translator. Provide highly readable, markdown-structured responses. Always use professional, direct, and helpful language.",
      },
    });

    res.json({ result: response.text });
  } catch (error: any) {
    console.error("Summarization error:", error);
    res.status(500).json({ error: error.message || "Failed to generate summary." });
  }
});

// AI Document Chat Endpoint
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { messages, documentContext } = req.body;
    if (!messages || !Array.isArray(messages)) {
      res.status(400).json({ error: "Messages array is required." });
      return;
    }

    const ai = getGenAI();
    const chatHistory = messages.map((m: any) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }],
    }));

    // Inject documentContext into the system instruction or first prompt
    const systemInstruction = `You are DocForge AI Chatbot. You assist users in understanding, querying, and analyzing their uploaded documents. We have parsed the user's active document contents below. Refer to this document context to answer the user truthfully. If the user asks general questions, assist them, but prioritize document-grounded answers.

Active Document Context:
${documentContext || "[No document uploaded yet]"}

Provide answers styled in professional Markdown.`;

    const lastMessage = chatHistory.pop();
    if (!lastMessage) {
      res.status(400).json({ error: "No query message found." });
      return;
    }

    // Creating model session
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      // We pass the full context as parts
      contents: [
        ...chatHistory,
        { role: lastMessage.role, parts: lastMessage.parts }
      ],
      config: {
        systemInstruction,
      },
    });

    res.json({ result: response.text });
  } catch (error: any) {
    console.error("AI Chat error:", error);
    res.status(500).json({ error: error.message || "Failed to chat with document." });
  }
});

// Document OCR Endpoint
app.post("/api/gemini/ocr", async (req, res) => {
  try {
    const { imageBase64, mimeType = "image/png" } = req.body;
    if (!imageBase64) {
      res.status(400).json({ error: "Base64 image data is required for OCR." });
      return;
    }

    // Clean base64 string if it contains prefix
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

    const ai = getGenAI();
    const imagePart = {
      inlineData: {
        mimeType,
        data: cleanBase64,
      },
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        imagePart,
        { text: "Perform a high-accuracy optical character recognition (OCR) on this file page. Extract ALL text contents perfectly, preserving the layout, tables (format as markdown tables), headings, and paragraphs. Do not add conversational headers or intros. Just output the extracted text content exactly as found." }
      ],
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("OCR analysis error:", error);
    res.status(500).json({ error: error.message || "OCR parsing failed." });
  }
});

// File Smart Classification & Analysis
app.post("/api/gemini/classify", async (req, res) => {
  try {
    const { textSnippet, fileName } = req.body;
    if (!textSnippet) {
      res.status(400).json({ error: "Text snippet is required." });
      return;
    }

    const ai = getGenAI();
    const prompt = `Analyze this file metadata and content snippet. Classify it and generate metadata attributes.
File Name: ${fileName || "Untitled"}
Snippet:\n${textSnippet.substring(0, 3000)}

Your output must be a valid JSON object matching this schema:
{
  "category": "Invoice" | "Contract" | "Receipt" | "Resume" | "Research Paper" | "Meeting Notes" | "Technical Manual" | "Personal Letter" | "General Text",
  "language": "English" | "Spanish" | "French" | "German" | "Chinese" | "Japanese" | "Other",
  "summary": "Brief 1-sentence summary",
  "suggestedTags": ["Tag1", "Tag2"],
  "estimatedSensitivity": "Low" | "Medium" | "High"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    console.error("Classification error:", error);
    res.status(500).json({ error: error.message || "Classification failed." });
  }
});


// -------------------------------------------------------------
// Vite Dev Server / Static Production Server Pipeline
// -------------------------------------------------------------

async function initializeServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode with Vite Middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware integrated.");
  } else {
    // Production Mode: Serve built SPA files in dist/
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production assets from ./dist");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`DocForge Full-stack service loaded on port ${PORT}`);
  });
}

initializeServer().catch((err) => {
  console.error("Failed to start full-stack server:", err);
});
