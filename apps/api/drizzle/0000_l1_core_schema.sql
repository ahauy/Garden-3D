CREATE TYPE "public"."age_gate_mode" AS ENUM('self_16_plus', 'guardian_consented');--> statement-breakpoint
CREATE TYPE "public"."audit_actor_role" AS ENUM('player', 'admin', 'system_cli');--> statement-breakpoint
CREATE TYPE "public"."catalog_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."diagnosis_cause" AS ENUM('overwater', 'underwater', 'low_light', 'sunburn', 'poor_soil', 'nutrient_deficit', 'nutrient_burn', 'pest_infestation', 'thermal_stress');--> statement-breakpoint
CREATE TYPE "public"."diagnosis_outcome" AS ENUM('open', 'recovered', 'died', 'replanted');--> statement-breakpoint
CREATE TYPE "public"."diagnosis_severity" AS ENUM('stressed', 'wilting', 'dead');--> statement-breakpoint
CREATE TYPE "public"."growth_stage" AS ENUM('seed', 'sprout', 'vegetative', 'flowering_fruiting', 'mature');--> statement-breakpoint
CREATE TYPE "public"."health_state" AS ENUM('healthy', 'stressed', 'wilting', 'dead');--> statement-breakpoint
CREATE TYPE "public"."locale_code" AS ENUM('vi-VN', 'en-US');--> statement-breakpoint
CREATE TYPE "public"."plant_category" AS ENUM('leafy', 'fruiting_root', 'flower', 'succulent');--> statement-breakpoint
CREATE TYPE "public"."scenario_attempt_status" AS ENUM('in_progress', 'completed', 'failed', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."space_environment_type" AS ENUM('mini_rooftop', 'balcony', 'open_plot', 'greenhouse');--> statement-breakpoint
CREATE TYPE "public"."space_mode" AS ENUM('sandbox', 'scenario');--> statement-breakpoint
CREATE TYPE "public"."space_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('player', 'admin');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'pending_erasure');--> statement-breakpoint
CREATE TABLE "almanac_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plant_species_id" uuid NOT NULL,
	"unlock_stage" varchar(64) NOT NULL,
	"i18n_content" jsonb NOT NULL,
	"status" "catalog_status" DEFAULT 'draft' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "almanac_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"almanac_entry_id" uuid NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "almanac_progress_user_entry_uk" UNIQUE("user_id","almanac_entry_id")
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"session_token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_sessions_session_token_hash_unique" UNIQUE("session_token_hash")
);
--> statement-breakpoint
CREATE TABLE "care_scenarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(128) NOT NULL,
	"space_template_id" uuid NOT NULL,
	"allowed_species_ids" jsonb NOT NULL,
	"initial_state" jsonb NOT NULL,
	"win_conditions" jsonb NOT NULL,
	"i18n_content" jsonb NOT NULL,
	"status" "catalog_status" DEFAULT 'draft' NOT NULL,
	CONSTRAINT "care_scenarios_slug_unique" UNIQUE("slug"),
	CONSTRAINT "care_scenarios_allowed_species_nonempty_chk" CHECK (jsonb_typeof("care_scenarios"."allowed_species_ids") = 'array' AND jsonb_array_length("care_scenarios"."allowed_species_ids") >= 1)
);
--> statement-breakpoint
CREATE TABLE "diagnosis_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plant_instance_id" uuid NOT NULL,
	"primary_cause" "diagnosis_cause" NOT NULL,
	"severity_peak" "diagnosis_severity" NOT NULL,
	"outcome" "diagnosis_outcome" NOT NULL,
	"opened_sim_minute" bigint NOT NULL,
	"resolved_sim_minute" bigint,
	"factor_snapshot" jsonb NOT NULL,
	"i18n_guidance" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "diagnosis_reports_opened_sim_minute_chk" CHECK ("diagnosis_reports"."opened_sim_minute" >= 0)
);
--> statement-breakpoint
CREATE TABLE "growing_spaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"space_template_id" uuid NOT NULL,
	"custom_name" varchar(120) NOT NULL,
	"mode" "space_mode" DEFAULT 'sandbox' NOT NULL,
	"status" "space_status" DEFAULT 'active' NOT NULL,
	"sim_clock_minutes" bigint DEFAULT 0 NOT NULL,
	"rng_state" bigint NOT NULL,
	"weather_state" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "growing_spaces_sim_clock_nonneg_chk" CHECK ("growing_spaces"."sim_clock_minutes" >= 0),
	CONSTRAINT "growing_spaces_version_pos_chk" CHECK ("growing_spaces"."version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "mastery_badges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"badge_code" varchar(128) NOT NULL,
	"earned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mastery_badges_user_code_uk" UNIQUE("user_id","badge_code")
);
--> statement-breakpoint
CREATE TABLE "plant_instances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"growing_space_id" uuid NOT NULL,
	"plant_species_id" uuid NOT NULL,
	"growth_stage" "growth_stage" NOT NULL,
	"health_state" "health_state" NOT NULL,
	"soil_type" varchar(64) NOT NULL,
	"vitality_bp" integer NOT NULL,
	"moisture_bp" integer NOT NULL,
	"light_bp" integer NOT NULL,
	"nutrient_bp" integer NOT NULL,
	"pest_bp" integer NOT NULL,
	"stress_ticks" integer DEFAULT 0 NOT NULL,
	"stage_ticks" integer DEFAULT 0 NOT NULL,
	"mature_unlocked" boolean DEFAULT false NOT NULL,
	"position_3d" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plant_instances_vitality_bp_chk" CHECK ("plant_instances"."vitality_bp" BETWEEN 0 AND 10000),
	CONSTRAINT "plant_instances_moisture_bp_chk" CHECK ("plant_instances"."moisture_bp" BETWEEN 0 AND 10000),
	CONSTRAINT "plant_instances_light_bp_chk" CHECK ("plant_instances"."light_bp" BETWEEN 0 AND 10000),
	CONSTRAINT "plant_instances_nutrient_bp_chk" CHECK ("plant_instances"."nutrient_bp" BETWEEN 0 AND 10000),
	CONSTRAINT "plant_instances_pest_bp_chk" CHECK ("plant_instances"."pest_bp" BETWEEN 0 AND 10000),
	CONSTRAINT "plant_instances_stress_ticks_chk" CHECK ("plant_instances"."stress_ticks" >= 0),
	CONSTRAINT "plant_instances_stage_ticks_chk" CHECK ("plant_instances"."stage_ticks" >= 0)
);
--> statement-breakpoint
CREATE TABLE "plant_species" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(128) NOT NULL,
	"category" "plant_category" NOT NULL,
	"i18n_content" jsonb NOT NULL,
	"care_thresholds" jsonb NOT NULL,
	"status" "catalog_status" DEFAULT 'draft' NOT NULL,
	CONSTRAINT "plant_species_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "scenario_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"care_scenario_id" uuid NOT NULL,
	"growing_space_id" uuid NOT NULL,
	"status" "scenario_attempt_status" NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "scenario_attempts_growing_space_id_unique" UNIQUE("growing_space_id")
);
--> statement-breakpoint
CREATE TABLE "space_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(128) NOT NULL,
	"environment_type" "space_environment_type" NOT NULL,
	"max_plant_slots" integer NOT NULL,
	"i18n_content" jsonb NOT NULL,
	"microclimate_defaults" jsonb NOT NULL,
	"status" "catalog_status" DEFAULT 'draft' NOT NULL,
	CONSTRAINT "space_templates_slug_unique" UNIQUE("slug"),
	CONSTRAINT "space_templates_max_plant_slots_chk" CHECK ("space_templates"."max_plant_slots" >= 1 AND "space_templates"."max_plant_slots" <= 16)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"display_name" varchar(64) NOT NULL,
	"role" "user_role" DEFAULT 'player' NOT NULL,
	"locale" "locale_code" DEFAULT 'vi-VN' NOT NULL,
	"age_gate_mode" "age_gate_mode" NOT NULL,
	"guardian_consent_at" timestamp with time zone,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"deletion_requested_at" timestamp with time zone,
	"purge_after_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_email_lowercase_chk" CHECK ("users"."email" = lower("users"."email")),
	CONSTRAINT "users_guardian_consent_chk" CHECK ("users"."age_gate_mode" = 'self_16_plus' OR "users"."guardian_consent_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_ref" text NOT NULL,
	"actor_role" "audit_actor_role" NOT NULL,
	"entity_type" varchar(64) NOT NULL,
	"entity_ref" text NOT NULL,
	"action" varchar(128) NOT NULL,
	"masked_diff" jsonb NOT NULL,
	"correlation_id" varchar(128) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "almanac_entries" ADD CONSTRAINT "almanac_entries_plant_species_id_plant_species_id_fk" FOREIGN KEY ("plant_species_id") REFERENCES "public"."plant_species"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "almanac_progress" ADD CONSTRAINT "almanac_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "almanac_progress" ADD CONSTRAINT "almanac_progress_almanac_entry_id_almanac_entries_id_fk" FOREIGN KEY ("almanac_entry_id") REFERENCES "public"."almanac_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_scenarios" ADD CONSTRAINT "care_scenarios_space_template_id_space_templates_id_fk" FOREIGN KEY ("space_template_id") REFERENCES "public"."space_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnosis_reports" ADD CONSTRAINT "diagnosis_reports_plant_instance_id_plant_instances_id_fk" FOREIGN KEY ("plant_instance_id") REFERENCES "public"."plant_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "growing_spaces" ADD CONSTRAINT "growing_spaces_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "growing_spaces" ADD CONSTRAINT "growing_spaces_space_template_id_space_templates_id_fk" FOREIGN KEY ("space_template_id") REFERENCES "public"."space_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mastery_badges" ADD CONSTRAINT "mastery_badges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plant_instances" ADD CONSTRAINT "plant_instances_growing_space_id_growing_spaces_id_fk" FOREIGN KEY ("growing_space_id") REFERENCES "public"."growing_spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plant_instances" ADD CONSTRAINT "plant_instances_plant_species_id_plant_species_id_fk" FOREIGN KEY ("plant_species_id") REFERENCES "public"."plant_species"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario_attempts" ADD CONSTRAINT "scenario_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario_attempts" ADD CONSTRAINT "scenario_attempts_care_scenario_id_care_scenarios_id_fk" FOREIGN KEY ("care_scenario_id") REFERENCES "public"."care_scenarios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario_attempts" ADD CONSTRAINT "scenario_attempts_growing_space_id_growing_spaces_id_fk" FOREIGN KEY ("growing_space_id") REFERENCES "public"."growing_spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "diagnosis_reports_plant_outcome_idx" ON "diagnosis_reports" USING btree ("plant_instance_id","outcome");--> statement-breakpoint
CREATE INDEX "growing_spaces_user_status_idx" ON "growing_spaces" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "plant_instances_growing_space_idx" ON "plant_instances" USING btree ("growing_space_id");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_correlation_id_idx" ON "audit_logs" USING btree ("correlation_id");