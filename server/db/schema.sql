CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('student', 'administrator')),
  active boolean NOT NULL DEFAULT true,
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY,
  original_file_name text NOT NULL,
  storage_key text NOT NULL,
  file_size integer NOT NULL,
  imported_at timestamptz NOT NULL,
  analysis_status text NOT NULL,
  analysis_status_label text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  analysis_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  interpretation jsonb,
  source_data bytea
);
CREATE INDEX IF NOT EXISTS projects_imported_at_idx ON projects(imported_at DESC);

CREATE TABLE IF NOT EXISTS repositories (
  id text PRIMARY KEY,
  owner text NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  branches jsonb NOT NULL DEFAULT '["main"]'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  UNIQUE(owner, name)
);

CREATE TABLE IF NOT EXISTS publications (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  project_id text REFERENCES projects(id) ON DELETE SET NULL,
  repository_id text REFERENCES repositories(id) ON DELETE RESTRICT,
  student_name text NOT NULL,
  project_name text,
  file_name text NOT NULL,
  repository_name text NOT NULL,
  repository_url text NOT NULL,
  branch text NOT NULL,
  commit_message text NOT NULL,
  created_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'failed')),
  github_commit_sha text,
  github_commit_url text,
  github_file_url text,
  error_details text
);
CREATE INDEX IF NOT EXISTS publications_user_created_idx ON publications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS publications_status_idx ON publications(status);
CREATE INDEX IF NOT EXISTS publications_file_name_idx ON publications(file_name);

CREATE TABLE IF NOT EXISTS integration_errors (
  id text PRIMARY KEY,
  type text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS integration_errors_created_idx ON integration_errors(created_at DESC);
