\getenv migrator_pw MIGRATOR_PW
\getenv runtime_pw RUNTIME_PW
SELECT 'CREATE ROLE cultura_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='cultura_migrator') \gexec
SELECT 'CREATE ROLE cultura_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='cultura_runtime') \gexec
ALTER ROLE cultura_migrator PASSWORD :'migrator_pw';
ALTER ROLE cultura_runtime PASSWORD :'runtime_pw';
SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database()) \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO cultura_migrator,cultura_runtime', current_database()) \gexec
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE,CREATE ON SCHEMA public TO cultura_migrator;
GRANT USAGE ON SCHEMA public TO cultura_runtime;
