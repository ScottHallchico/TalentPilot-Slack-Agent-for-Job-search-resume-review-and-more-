import { App } from '@slack/bolt';
import { env } from './config';
import { logger } from './utils/logger';

import { registerEvents } from './slack/events';
import { registerAssistant } from './slack/assistant';

const app = new App({
  token: env.SLACK_BOT_TOKEN,
  appToken: env.SLACK_APP_TOKEN,
  signingSecret: env.SLACK_SIGNING_SECRET,
  socketMode: true,
  port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3000,
});

registerEvents(app);
registerAssistant(app);

import { findMatchingJobs } from './services/search/jobMatcher';
import { buildJobCard } from './slack/blocks';

app.event('app_mention', async ({ event, say, client }) => {
  try {
    const text = event.text.toLowerCase();

    if (text.includes('find') && text.includes('job') || text.includes('search') && text.includes('job')) {
      const loading = await say('🔍 Searching for live opportunities that match your parsed profile...');
      try {
        const jobs = await findMatchingJobs(event.user, client);
        if (jobs.length === 0) {
          await say('I could not find any matching jobs right now. Try broadening your skills!');
          return;
        }

        let blocks: any[] = [
          { type: 'header', text: { type: 'plain_text', text: '🎯 Your Top Job Matches', emoji: true } }
        ];

        for (const job of jobs) {
          blocks = blocks.concat(buildJobCard(job));
        }

        await client.chat.update({
          channel: event.channel,
          ts: loading.ts as string,
          blocks,
          text: 'Here are your top matches!'
        });
      } catch (e: any) {
        await say(`❌ Failed to search jobs: ${e.message}`);
      }
      return;
    }

    await say(`🟢 TalentPilot is live, <@${event.user}>! You can say "find jobs" or upload a resume in a DM!`);
  } catch (error) {
    logger.error({ error }, 'Failed to respond to app_mention');
  }
});

(async () => {
  try {
    await app.start();
    logger.info('⚡️ Bolt app is running in Socket Mode!');
  } catch (error) {
    logger.error({ error }, 'Failed to start Bolt app');
    process.exit(1);
  }
})();
