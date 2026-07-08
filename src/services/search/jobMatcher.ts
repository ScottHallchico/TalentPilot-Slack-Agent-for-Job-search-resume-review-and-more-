import { WebClient } from '@slack/web-api';
import { db } from '../../db/client';
import { jobListings, users } from '../../db/schema';
import { eq, inArray } from 'drizzle-orm';
import { env } from '../../config';
import { logger } from '../../utils/logger';

export interface RankedJob {
  id: string;
  company: string;
  title: string;
  description: string;
  location: string | null;
  url: string | null;
  score: number;
  matchPercentage: number;
}

export async function findMatchingJobs(slackUserId: string, client: WebClient): Promise<RankedJob[]> {
  try {
    // 1. Get user profile
    const userRecords = await db.select().from(users).where(eq(users.slackUserId, slackUserId)).limit(1);
    if (!userRecords.length || !userRecords[0].parsedProfile) {
      throw new Error('Profile not found. Please upload your resume first.');
    }
    
    const profile = userRecords[0].parsedProfile as any;
    const userSkills = new Set((profile.skills || []).map((s: string) => s.toLowerCase()));

    // 2. We use the database jobListings table instead of slack search API directly 
    // to avoid requiring user-tokens (which are harder to set up in a hackathon).
    // The listings are synced by seed-jobs and can be queried easily.
    const jobs = await db.select().from(jobListings);

    // 3. Score the jobs using Jaccard-like similarity on skills
    const scoredJobs = jobs.map(job => {
      let score = 0;
      const jobSkills = (job.requiredSkills as string[]) || [];
      
      let matches = 0;
      for (const skill of jobSkills) {
        if (userSkills.has(skill.toLowerCase())) {
          matches++;
        }
      }
      
      const matchPercentage = jobSkills.length > 0 ? Math.round((matches / jobSkills.length) * 100) : 50;
      
      // Bonus if location matches (simplistic)
      let locationBonus = 0;
      if (profile.location && job.location && job.location.toLowerCase().includes(profile.location.toLowerCase())) {
        locationBonus = 20;
      }

      score = matchPercentage + locationBonus;

      return {
        id: job.id,
        company: job.company,
        title: job.title,
        description: job.description || '',
        location: job.location,
        url: job.sourceUrl,
        score,
        matchPercentage
      };
    });

    // 4. Sort and return top 5
    scoredJobs.sort((a, b) => b.score - a.score);
    return scoredJobs.slice(0, 5);
  } catch (error) {
    logger.error({ error, slackUserId }, 'Failed to find matching jobs');
    throw error;
  }
}
