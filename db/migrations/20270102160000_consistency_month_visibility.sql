-- migrate:up
CREATE TABLE consistency.month_settings (
  tracker_id uuid NOT NULL,
  member_id uuid NOT NULL,
  month_start date NOT NULL CHECK (extract(day FROM month_start) = 1),
  visibility text NOT NULL DEFAULT 'members' CHECK (visibility IN ('private', 'members')),
  PRIMARY KEY (tracker_id, member_id, month_start),
  FOREIGN KEY (tracker_id, member_id) REFERENCES consistency.memberships (tracker_id, account_id)
);

-- Existing tasks (including their recurring occurrences) and check-ins retain
-- their private fallback. Explicit day choices continue to take precedence.
ALTER TABLE consistency.tasks ADD COLUMN shared_by_default boolean NOT NULL DEFAULT false;
ALTER TABLE consistency.check_ins ADD COLUMN shared_by_default boolean NOT NULL DEFAULT false;
ALTER TABLE consistency.day_settings ALTER COLUMN visibility SET DEFAULT 'members';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT SELECT, INSERT, UPDATE ON consistency.month_settings TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
ALTER TABLE consistency.day_settings ALTER COLUMN visibility SET DEFAULT 'private';
ALTER TABLE consistency.check_ins DROP COLUMN shared_by_default;
ALTER TABLE consistency.tasks DROP COLUMN shared_by_default;
DROP TABLE consistency.month_settings;
