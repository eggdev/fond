CREATE TABLE IF NOT EXISTS sync_workflow_states (
  organization_id TEXT NOT NULL,
  workflow_name TEXT NOT NULL,
  instance_id TEXT NOT NULL,
  state TEXT NOT NULL,
  version INTEGER NOT NULL,
  terminal INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, workflow_name, instance_id)
);

CREATE TABLE IF NOT EXISTS sync_workflow_events (
  organization_id TEXT NOT NULL,
  workflow_name TEXT NOT NULL,
  instance_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  from_state TEXT NOT NULL,
  to_state TEXT NOT NULL,
  version INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, workflow_name, instance_id, event_id)
);

CREATE INDEX IF NOT EXISTS sync_workflow_states_org_workflow
  ON sync_workflow_states (organization_id, workflow_name, updated_at);
