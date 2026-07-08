import * as dotenv from 'dotenv';
dotenv.config();

export const env = {
  SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN || '',
  SLACK_APP_TOKEN: process.env.SLACK_APP_TOKEN || '',
  SLACK_SIGNING_SECRET: process.env.SLACK_SIGNING_SECRET || '',
  SLACK_USER_TOKEN: process.env.SLACK_USER_TOKEN || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  LLM_MODEL: process.env.LLM_MODEL || 'gemini-3.5-flash',
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/talentpilot',
  MCP_SERVER_PORT: parseInt(process.env.MCP_SERVER_PORT || '3001', 10),
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  JOB_CHANNEL_NAME: process.env.JOB_CHANNEL_NAME || 'job-listings',
};
