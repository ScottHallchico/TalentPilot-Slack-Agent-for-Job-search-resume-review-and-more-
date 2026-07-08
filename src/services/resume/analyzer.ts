import { Type } from '@google/genai';
import { generateStructuredContent } from '../llm/client';
import { RESUME_CRITIQUE_SYSTEM_PROMPT } from '../llm/prompts';
import { logger } from '../../utils/logger';

export interface SectionCritique {
  section: string;
  score: number;
  feedback: string;
}

export interface ResumeCritique {
  overallScore: number;
  sections: SectionCritique[];
}

export async function analyzeResume(resumeText: string): Promise<ResumeCritique> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      overallScore: { type: Type.NUMBER, description: 'Overall score out of 10' },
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
  };

  try {
    const critique = await generateStructuredContent(
      RESUME_CRITIQUE_SYSTEM_PROMPT,
      `Please evaluate the following resume:\n\n${resumeText}`,
      schema
    );
    return critique as ResumeCritique;
  } catch (error) {
    logger.error({ error }, 'Failed to analyze resume');
    throw error;
  }
}
