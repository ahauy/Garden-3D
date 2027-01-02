DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'greenspace_app') THEN
    CREATE ROLE greenspace_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;--> statement-breakpoint
GRANT USAGE ON SCHEMA "public" TO greenspace_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  "users",
  "auth_sessions",
  "space_templates",
  "growing_spaces",
  "plant_species",
  "plant_instances",
  "diagnosis_reports",
  "almanac_entries",
  "almanac_progress",
  "mastery_badges",
  "care_scenarios",
  "scenario_attempts"
TO greenspace_app;--> statement-breakpoint
REVOKE ALL ON TABLE "audit_logs" FROM PUBLIC, greenspace_app;--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "audit_logs" TO greenspace_app;
