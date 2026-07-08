CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"company" varchar(255) NOT NULL,
	"job_title" varchar(255) NOT NULL,
	"job_url" varchar(1024),
	"cover_letter" text,
	"status" varchar(50) DEFAULT 'drafted' NOT NULL,
	"applied_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slack_message_ts" varchar(255) NOT NULL,
	"channel_id" varchar(255) NOT NULL,
	"company" varchar(255) NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"required_skills" jsonb,
	"location" varchar(255),
	"source_url" varchar(1024),
	"posted_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "job_listings_slack_message_ts_unique" UNIQUE("slack_message_ts")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slack_user_id" varchar(255) NOT NULL,
	"display_name" varchar(255),
	"parsed_profile" jsonb,
	"raw_resume_text" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_slack_user_id_unique" UNIQUE("slack_user_id")
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;