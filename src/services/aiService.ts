export interface AIChatMessage {
  role: 'user' | 'model';
  content: string;
}

export const aiService = {
  /**
   * Request document text summarization, translation, notes generation, or study guides
   */
  async summarize(text: string, type: 'summary' | 'key_points' | 'study_guide' | 'notes' | 'translate', language?: string): Promise<string> {
    const response = await fetch("/api/gemini/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, type, language })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Failed to generate AI insights.");
    }

    const data = await response.json();
    return data.result;
  },

  /**
   * Question answering/Chat thread with uploaded document context
   */
  async chatWithDoc(messages: AIChatMessage[], documentContext: string): Promise<string> {
    const response = await fetch("/api/gemini/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, documentContext })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "AI chat query failed.");
    }

    const data = await response.json();
    return data.result;
  },

  /**
   * Run high-accuracy OCR on image page
   */
  async runOCR(imageBase64: string, mimeType: string = "image/png"): Promise<string> {
    const response = await fetch("/api/gemini/ocr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64, mimeType })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "AI OCR processing failed.");
    }

    const data = await response.json();
    return data.text;
  },

  /**
   * Smart file classification and metadata tag generation
   */
  async classifyFile(textSnippet: string, fileName: string): Promise<{
    category: string;
    language: string;
    summary: string;
    suggestedTags: string[];
    estimatedSensitivity: string;
  }> {
    const response = await fetch("/api/gemini/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ textSnippet, fileName })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Classification failed.");
    }

    return await response.json();
  }
};
