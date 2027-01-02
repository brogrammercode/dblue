-- migrate:up
ALTER TABLE platform.accounts
  ADD COLUMN avatar_url text CHECK (avatar_url IS NULL OR (avatar_url ~ '^https://' AND char_length(avatar_url) <= 2048));

-- migrate:down
ALTER TABLE platform.accounts
  DROP COLUMN IF EXISTS avatar_url;
