import { App, Assistant } from '@slack/bolt';
import { logger } from '../utils/logger';

export function registerAssistant(app: App) {
  const assistant = new Assistant({
    threadStarted: async ({ say, setSuggestedPrompts, saveThreadContext }) => {
      try {
        await setSuggestedPrompts({
          prompts: [
            { title: '📝 Resume Critique', message: 'I want to upload my resume for a detailed critique' },
            { title: '🔍 Find Jobs', message: 'Find jobs matching my profile' },
            { title: '📊 Application Tracker', message: 'Show my application tracker' },
          ],
        });
      } catch (error) {
        logger.error({ error }, 'Failed in assistant threadStarted');
      }
    },

    userMessage: async ({ message, say, setTitle, setStatus, client }) => {
      try {
        await setStatus('Thinking...');
        
        const text = message.text?.toLowerCase() || '';
        
        if (text.includes('find job') || text.includes('search job') || text.includes('matching job')) {
          await say('🔍 Searching for live opportunities that match your parsed profile...');
          
          try {
            const jobs = await findMatchingJobs(message.user, client);
            
            if (jobs.length === 0) {
              await say('I could not find any matching jobs right now. Try broadening your skills!');
              return;
            }

            let blocks: any[] = [
              {
                type: 'header',
                text: { type: 'plain_text', text: '🎯 Your Top Job Matches', emoji: true }
              }
            ];

            for (const job of jobs) {
              blocks = blocks.concat(buildJobCard(job));
            }

            await client.chat.postMessage({
              channel: message.channel,
              thread_ts: message.thread_ts,
              blocks,
              text: 'Here are your top matches!'
            });
            
          } catch (e: any) {
            await say(`❌ Failed to search jobs: ${e.message}`);
          }
          return;
        }

        // Default fallback
        await say(`You said: ${message.text}. I am currently set up to analyze resumes (drop a file!) or search for jobs (say "find jobs").`);
      } catch (error) {
        logger.error({ error }, 'Failed in assistant userMessage');
      }
    },
  });

  app.assistant(assistant);
}
