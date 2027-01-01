#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v runtime_password="$DBL_LOCAL_RUNTIME_PASSWORD" <<'SQL'
CREATE ROLE dblue_runtime LOGIN PASSWORD :'runtime_password';
GRANT CONNECT ON DATABASE dblue TO dblue_runtime;
CREATE DATABASE dblue_test OWNER dblue_migrator;
GRANT CONNECT ON DATABASE dblue_test TO dblue_runtime;
SQL
