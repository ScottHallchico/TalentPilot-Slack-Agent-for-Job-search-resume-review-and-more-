import { pgTable, uuid, text, timestamp, varchar, jsonb } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  slackUserId: varchar('slack_user_id', { length: 255 }).notNull().unique(),
  displayName: varchar('display_name', { length: 255 }),
  parsedProfile: jsonb('parsed_profile'),
  rawResumeText: text('raw_resume_text'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const applications = pgTable('applications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  company: varchar('company', { length: 255 }).notNull(),
  jobTitle: varchar('job_title', { length: 255 }).notNull(),
  jobUrl: varchar('job_url', { length: 1024 }),
  coverLetter: text('cover_letter'),
  status: varchar('status', { length: 50 }).notNull().default('drafted'),
  appliedAt: timestamp('applied_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const jobListings = pgTable('job_listings', {
  id: uuid('id').defaultRandom().primaryKey(),
  slackMessageTs: varchar('slack_message_ts', { length: 255 }).notNull().unique(),
  channelId: varchar('channel_id', { length: 255 }).notNull(),
  company: varchar('company', { length: 255 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  requiredSkills: jsonb('required_skills'),
  location: varchar('location', { length: 255 }),
  sourceUrl: varchar('source_url', { length: 1024 }),
  postedAt: timestamp('posted_at').defaultNow().notNull(),
});
