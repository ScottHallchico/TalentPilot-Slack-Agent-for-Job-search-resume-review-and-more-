import { GoogleGenAI, Type, Schema } from '@google/genai';
import { env } from '../../config';
import { logger } from '../../utils/logger';

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

export async function generateStructuredContent(
  systemInstruction: string,
  prompt: string,
  responseSchema: Schema
): Promise<any> {
  try {
    const response = await ai.models.generateContent({
      model: env.LLM_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.2,
      },
    });

    const text = response.text;
    if (!text) throw new Error('No content returned from LLM');
    
    return JSON.parse(text);
  } catch (error) {
    logger.error({ error }, 'Failed to generate structured content from Gemini');
    throw error;
  }
}

export async function generateText(
  systemInstruction: string,
  prompt: string
): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: env.LLM_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    if (!response.text) throw new Error('No content returned from LLM');
    return response.text;
  } catch (error) {
    logger.error({ error }, 'Failed to generate text from Gemini');
    throw error;
  }
}
