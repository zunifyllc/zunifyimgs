CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"purpose" text NOT NULL,
	"provider_file_key" text NOT NULL,
	"preview_file_key" text,
	"original_filename" text NOT NULL,
	"detected_mime" text NOT NULL,
	"byte_size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"has_transparency" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_id_owner_uq" UNIQUE("id","owner_id")
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"title" text NOT NULL,
	"original_asset_id" uuid NOT NULL,
	"watermark_asset_id" uuid,
	"schema_version" integer DEFAULT 1 NOT NULL,
	"editor_state" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"idempotency_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "storage_cleanup_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"provider_file_key" text NOT NULL,
	"reason" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_original_asset_owner_fk" FOREIGN KEY ("original_asset_id","owner_id") REFERENCES "public"."media_assets"("id","owner_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_watermark_asset_owner_fk" FOREIGN KEY ("watermark_asset_id","owner_id") REFERENCES "public"."media_assets"("id","owner_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "media_assets_provider_file_key_uidx" ON "media_assets" USING btree ("provider_file_key");--> statement-breakpoint
CREATE INDEX "media_assets_owner_created_idx" ON "media_assets" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "media_assets_owner_status_idx" ON "media_assets" USING btree ("owner_id","status");--> statement-breakpoint
CREATE INDEX "projects_owner_updated_idx" ON "projects" USING btree ("owner_id","updated_at");--> statement-breakpoint
CREATE INDEX "projects_original_asset_idx" ON "projects" USING btree ("original_asset_id");--> statement-breakpoint
CREATE INDEX "projects_watermark_asset_idx" ON "projects" USING btree ("watermark_asset_id");--> statement-breakpoint
CREATE UNIQUE INDEX "projects_owner_idempotency_uidx" ON "projects" USING btree ("owner_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "storage_cleanup_status_idx" ON "storage_cleanup_jobs" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "storage_cleanup_provider_key_uidx" ON "storage_cleanup_jobs" USING btree ("provider_file_key");