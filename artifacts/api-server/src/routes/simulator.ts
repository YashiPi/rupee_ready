import { Router } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const geminiModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

const router = Router();

router.post("/simulator/story", async (req, res) => {
  const { eventName, eventDescription, assetReturns } = req.body;

  if (!eventName || !eventDescription) {
    res.status(400).json({ error: "Missing eventName or eventDescription" });
    return;
  }

  const assetsInfo = Object.entries(assetReturns || {})
    .map(([asset, ret]) => `${asset}: ${(ret as number) > 0 ? "+" : ""}${((ret as number) * 100).toFixed(1)}%`)
    .join(", ");

  const prompt = `You are a financial news writer for Indian markets. Given this Indian market event, generate a JSON response.

Event: ${eventName}
Context: ${eventDescription}
Asset Performance: ${assetsInfo}

Return ONLY a valid JSON object with:
{
  "headline": "A punchy, dramatic breaking news headline (max 15 words, like a news ticker)",
  "explanation": "A 2-3 sentence plain-English explanation of what happened and why different assets were affected the way they were. Use simple language for a young Indian investor."
}

Make it feel real and urgent. Reference Indian market context. No markdown, just JSON.`;

  try {
    const result = await geminiModel.generateContent(prompt);
    const rawText = result.response.text().trim().replace(/^```json\n?/, "").replace(/\n?```$/, "");
    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (err: any) {
    console.error("Simulator story error:", err?.message || err);
    res.status(500).json({
      headline: eventName,
      explanation: eventDescription,
    });
  }
});

export default router;
