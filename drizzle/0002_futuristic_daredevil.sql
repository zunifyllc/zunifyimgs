ALTER TABLE "media_assets" ADD COLUMN "encrypted_byte_size" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "storage_mode" text DEFAULT 'legacy-private' NOT NULL;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "encryption_version" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "key_version" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "wrapped_dek" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "encryption_nonce" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "encryption_auth_tag" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "preview_mime" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "preview_encrypted_byte_size" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "preview_wrapped_dek" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "preview_encryption_nonce" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "preview_encryption_auth_tag" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "media_assets_owner_idempotency_uidx" ON "media_assets" USING btree ("owner_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "media_assets_owner_purpose_idx" ON "media_assets" USING btree ("owner_id","purpose","status");