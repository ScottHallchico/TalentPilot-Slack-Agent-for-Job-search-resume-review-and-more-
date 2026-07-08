import { ResumeCritique } from '../services/resume/analyzer';

export function buildCritiqueBlocks(critique: ResumeCritique) {
  const blocks: any[] = [
    {
      type: 'header',
      text: { type: 'plain_text', text: '📝 Resume Critique', emoji: true }
    }
  ];

  for (const section of critique.sections) {
    let emoji = '🟢';
    if (section.score < 5) emoji = '🔴';
    else if (section.score < 8) emoji = '🟡';

    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*${section.section}* — ${emoji} ${section.score}/10\n${section.feedback}`
      }
    });
  }

  blocks.push({ type: 'divider' });

  blocks.push({
    type: 'section',
    text: {
      type: 'mrkdwn',
      text: `*Overall Score: ${critique.overallScore} / 10*`
    }
  });

  return blocks;
}
import { RankedJob } from '../services/search/jobMatcher';

export function buildJobCard(job: RankedJob) {
  let emoji = '🟢';
  if (job.matchPercentage < 50) emoji = '🔴';
  else if (job.matchPercentage < 80) emoji = '🟡';

  return [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*${job.title}* at _${job.company}_\n📍 ${job.location || 'Remote'} · 🔗 <${job.url}|View Listing>\n🎯 Match: *${job.matchPercentage}%* ${emoji}\n\n${job.description.substring(0, 150)}...`
      },
      accessory: {
        type: 'button',
        text: { type: 'plain_text', text: '🚀 Apply' },
        action_id: 'apply_job',
        value: job.id,
        style: 'primary'
      }
    },
    { type: 'divider' }
  ];
}
