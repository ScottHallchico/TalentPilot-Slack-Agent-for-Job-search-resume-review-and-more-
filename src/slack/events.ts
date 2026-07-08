import { App } from '@slack/bolt';
import { env } from '../config';
import { logger } from '../utils/logger';
import { parseResume } from '../services/resume/parser';
import { analyzeResume } from '../services/resume/analyzer';
import { extractAndStoreProfile } from '../services/resume/profile';
import { buildCritiqueBlocks } from './blocks';

export function registerEvents(app: App) {
  app.event('file_shared', async ({ event, client }) => {
    let channelId: string | undefined;
    let loadingTs: string | undefined;

    try {
      const fileId = event.file_id;
      console.log('[events] file_shared received, fileId:', fileId);

      const fileInfo = await client.files.info({ file: fileId });
      const file = fileInfo.file;
      if (!file || !file.url_private_download) {
        logger.warn('File not found or missing download URL');
        return;
      }

      const filetype = file.filetype || 'txt';
      console.log('[events] filetype:', filetype, 'name:', file.name);
      if (!['pdf', 'docx', 'doc', 'txt'].includes(filetype)) {
        return;
      }

      channelId = event.channel_id;

      // Send loading message
      const loadingMsg = await client.chat.postMessage({
        channel: channelId,
        text: '⏳ Analyzing your resume...'
      });
      loadingTs = loadingMsg.ts as string;

      // Download file
      console.log('[events] Downloading file from:', file.url_private_download);
      const response = await fetch(file.url_private_download, {
        headers: { Authorization: `Bearer ${env.SLACK_BOT_TOKEN}` }
      });
      if (!response.ok) throw new Error(`File download failed: ${response.status}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      console.log('[events] Downloaded buffer size:', buffer.length);

      // Parse
      const text = await parseResume(buffer, filetype);
      console.log('[events] Parsed resume text length:', text.length);

      // Analyze and Extract concurrently
      console.log('[events] Starting LLM analysis with model:', env.LLM_MODEL);
      const [critique, profile] = await Promise.all([
        analyzeResume(text),
        extractAndStoreProfile(event.user_id, text)
      ]);
      console.log('[events] LLM analysis complete, overallScore:', critique.overallScore);

      // Update message with critique
      await client.chat.update({
        channel: channelId,
        ts: loadingTs,
        text: 'Here is your resume critique:',
        blocks: buildCritiqueBlocks(critique)
      });

    } catch (error: any) {
      logger.error({ error }, 'Failed to handle file_shared event');
      console.error('[events] FULL ERROR:', error);

      // Update the loading message so user isn't stuck
      if (channelId && loadingTs) {
        try {
          await client.chat.update({
            channel: channelId,
            ts: loadingTs,
            text: `❌ Sorry, something went wrong analyzing your resume: ${error?.message || 'Unknown error'}. Please try again.`
          });
        } catch (updateErr) {
          logger.error({ updateErr }, 'Failed to update error message');
        }
      }
    }
  });
}

