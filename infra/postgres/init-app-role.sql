-- Local development role matching migration 0001_l1_audit_logs_permissions.sql.
-- Table grants and audit_logs REVOKE UPDATE/DELETE are applied by migrations.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'greenspace_app') THEN
    CREATE ROLE greenspace_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;
