-- Runs once on first Postgres start (empty data dir).
-- Enable pgvector in BOTH databases, since the orchestrator's Prisma schema
-- also uses the `vector` type (knowledge_chunks.embedding).

-- The orchestrator DB ("orchestrator") is created by POSTGRES_DB; enable vector on it.
\connect orchestrator
CREATE EXTENSION IF NOT EXISTS vector;

-- Create the agents DB and enable vector on it too.
CREATE DATABASE workflow_os;
\connect workflow_os
CREATE EXTENSION IF NOT EXISTS vector;