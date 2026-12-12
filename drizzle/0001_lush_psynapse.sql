CREATE TABLE "account_deletion_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"status" text DEFAULT 'processing' NOT NULL,
	"projects_deleted" integer DEFAULT 0 NOT NULL,
	"assets_queued" integer DEFAULT 0 NOT NULL,
	"reason" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "favorite_tools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"tool_slug" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit_buckets" (
	"bucket_key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"window_start" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tool_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"tool_slug" text NOT NULL,
	"usage_count" integer DEFAULT 1 NOT NULL,
	"last_used_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"full_name" text DEFAULT '' NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"country" text DEFAULT '' NOT NULL,
	"avatar_asset_id" uuid,
	"preferred_language" text DEFAULT 'en' NOT NULL,
	"preferred_theme" text DEFAULT 'system' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "storage_cleanup_jobs" ADD COLUMN "next_retry_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "storage_cleanup_jobs" ADD COLUMN "locked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "storage_cleanup_jobs" ADD COLUMN "locked_by" text;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_avatar_asset_owner_fk" FOREIGN KEY ("avatar_asset_id","user_id") REFERENCES "public"."media_assets"("id","owner_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_deletion_requests_owner_idx" ON "account_deletion_requests" USING btree ("owner_id","requested_at");--> statement-breakpoint
CREATE UNIQUE INDEX "favorite_tools_owner_slug_uidx" ON "favorite_tools" USING btree ("owner_id","tool_slug");--> statement-breakpoint
CREATE INDEX "favorite_tools_owner_created_idx" ON "favorite_tools" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "rate_limit_buckets_expires_idx" ON "rate_limit_buckets" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tool_history_owner_slug_uidx" ON "tool_history" USING btree ("owner_id","tool_slug");--> statement-breakpoint
CREATE INDEX "tool_history_owner_last_used_idx" ON "tool_history" USING btree ("owner_id","last_used_at");--> statement-breakpoint
CREATE INDEX "user_profiles_avatar_idx" ON "user_profiles" USING btree ("avatar_asset_id");--> statement-breakpoint
CREATE INDEX "storage_cleanup_retry_idx" ON "storage_cleanup_jobs" USING btree ("status","next_retry_at");