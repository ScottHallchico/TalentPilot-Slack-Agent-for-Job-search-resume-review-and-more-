import { WebClient } from '@slack/web-api';
import { env } from '../src/config';
import { db } from '../src/db/client';
import { jobListings } from '../src/db/schema';

const client = new WebClient(env.SLACK_BOT_TOKEN);

const mockJobs = [
  {
    company: 'Stripe',
    title: 'Senior Frontend Engineer',
    description: 'Looking for a React expert to build our new billing dashboard. Typescript and React required.',
    location: 'Remote',
    url: 'https://stripe.com/jobs',
    skills: ['React', 'TypeScript', 'Frontend', 'JavaScript']
  },
  {
    company: 'OpenAI',
    title: 'Machine Learning Researcher',
    description: 'Train large language models. Python, PyTorch, and deep learning experience required.',
    location: 'San Francisco, CA',
    url: 'https://openai.com/jobs',
    skills: ['Python', 'PyTorch', 'Deep Learning', 'Machine Learning', 'AI']
  },
  {
    company: 'Vercel',
    title: 'Full Stack Developer',
    description: 'Help us build the next generation of web infrastructure. Next.js, Node.js, and Postgres.',
    location: 'Remote',
    url: 'https://vercel.com/jobs',
    skills: ['Next.js', 'Node.js', 'PostgreSQL', 'TypeScript', 'React']
  },
  {
    company: 'Discord',
    title: 'Backend Systems Engineer',
    description: 'Scale our real-time messaging infrastructure. Rust, Go, and distributed systems.',
    location: 'San Francisco, CA',
    url: 'https://discord.com/jobs',
    skills: ['Rust', 'Go', 'Distributed Systems', 'Backend']
  }
];

async function seed() {
  try {
    // Find the job channel
    console.log('Finding channel:', env.JOB_CHANNEL_NAME);
    let channelId = '';
    const listRes = await client.conversations.list({ types: 'public_channel', limit: 1000 });
    
    console.log('Channels found:', listRes.channels?.map(c => c.name).join(', '));
    const channel = listRes.channels?.find(c => c.name === env.JOB_CHANNEL_NAME);
    if (!channel) {
      console.log(`Channel #${env.JOB_CHANNEL_NAME} not found. Creating it...`);
      const createRes = await client.conversations.create({ name: env.JOB_CHANNEL_NAME });
      channelId = createRes.channel!.id!;
    } else {
      channelId = channel.id!;
    }

    // Join the channel
    try {
      await client.conversations.join({ channel: channelId });
    } catch (e: any) {
      console.log('Already in channel or could not join:', e.message);
    }

    // Post jobs
    console.log(`Seeding jobs into channel ${channelId}...`);
    for (const job of mockJobs) {
      const msg = `*${job.title}* at _${job.company}_\n📍 ${job.location}\n\n${job.description}\n\n*Required Skills:* ${job.skills.join(', ')}\n🔗 ${job.url}`;
      
      const res = await client.chat.postMessage({
        channel: channelId,
        text: msg,
        unfurl_links: false
      });

      // Insert into DB
      await db.insert(jobListings).values({
        slackMessageTs: res.ts!,
        channelId: channelId,
        company: job.company,
        title: job.title,
        description: job.description,
        location: job.location,
        sourceUrl: job.url,
        requiredSkills: job.skills,
        postedAt: new Date()
      });
      console.log(`Posted and saved: ${job.title} at ${job.company}`);
    }

    console.log('✅ Seeding complete!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding jobs:', error);
    process.exit(1);
  }
}

seed();
