CREATE TABLE IF NOT EXISTS shopping_list_item (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  name TEXT NOT NULL,
  quantity TEXT NOT NULL,
  aisle TEXT NOT NULL,
  checked INTEGER NOT NULL,
  note TEXT NOT NULL,
  added_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS shopping_list_item_org_space_idx
  ON shopping_list_item (organization_id, space_id, checked ASC, created_at DESC);
