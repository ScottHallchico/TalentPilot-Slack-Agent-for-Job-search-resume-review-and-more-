import { Type } from '@google/genai';
import { generateStructuredContent } from '../llm/client';
import { PROFILE_EXTRACTION_SYSTEM_PROMPT } from '../llm/prompts';
import { db } from '../../db/client';
import { users } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { logger } from '../../utils/logger';

export interface UserProfile {
  skills: string[];
  experience: { company: string; title: string; years: number }[];
  education: string[];
  location: string;
}

export async function extractAndStoreProfile(slackUserId: string, resumeText: string): Promise<UserProfile> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      skills: { type: Type.ARRAY, items: { type: Type.STRING } },
      experience: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            company: { type: Type.STRING },
            title: { type: Type.STRING },
            years: { type: Type.NUMBER }
          },
          required: ['company', 'title', 'years']
        }
      },
      education: { type: Type.ARRAY, items: { type: Type.STRING } },
      location: { type: Type.STRING }
    },
    required: ['skills', 'experience', 'education', 'location']
  };

  try {
    const profileData = await generateStructuredContent(
      PROFILE_EXTRACTION_SYSTEM_PROMPT,
      `Extract the profile from the following resume:\n\n${resumeText}`,
      schema
    );

    const profile = profileData as UserProfile;

    // Upsert user to DB
    const existingUser = await db.select().from(users).where(eq(users.slackUserId, slackUserId)).limit(1);
    if (existingUser.length > 0) {
      await db.update(users).set({ parsedProfile: profile, rawResumeText: resumeText, updatedAt: new Date() }).where(eq(users.slackUserId, slackUserId));
    } else {
      await db.insert(users).values({ slackUserId, parsedProfile: profile, rawResumeText: resumeText });
    }

    return profile;
  } catch (error) {
    logger.error({ error }, 'Failed to extract and store profile');
    throw error;
  }
}
