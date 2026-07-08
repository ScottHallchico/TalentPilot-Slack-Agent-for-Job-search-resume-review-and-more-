import { GoogleGenAI, Type } from '@google/genai';
import { env } from './src/config';

(async () => {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  // Test 1: plain text (no schema)
  try {
    const r = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: 'Evaluate this resume excerpt: "John Doe, 5 years React, worked at Google". Give a JSON with overallScore (number) and sections (array of {section, score, feedback}).',
      config: { temperature: 0.2 }
    });
    console.log('Plain text SUCCESS:', r.text?.substring(0, 200));
  } catch (e: any) {
    console.log('Plain text FAILED:', e.status, e.message?.substring(0, 150));
  }

  // Test 2: structured output with schema
  try {
    const r = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: 'Evaluate this resume: "John Doe, 5 years React, worked at Google"',
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.NUMBER },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  section: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  feedback: { type: Type.STRING }
                },
                required: ['section', 'score', 'feedback']
              }
            }
          },
          required: ['overallScore', 'sections']
        },
        temperature: 0.2,
      }
    });
    console.log('Structured SUCCESS:', r.text?.substring(0, 200));
  } catch (e: any) {
    console.log('Structured FAILED:', e.status, e.message?.substring(0, 300));
  }

  // Test 3: try gemini-2.5-flash with structured
  try {
    const r = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: 'Say hello',
      config: {
        responseMimeType: 'application/json',
        responseSchema: { type: Type.OBJECT, properties: { greeting: { type: Type.STRING } } },
      }
    });
    console.log('gemini-2.5-flash structured SUCCESS:', r.text);
  } catch (e: any) {
    console.log('gemini-2.5-flash structured FAILED:', e.status, e.message?.substring(0, 200));
  }
})();
