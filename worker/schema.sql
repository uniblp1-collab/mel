-- New isolated QA database only. Never apply to production.
CREATE TABLE backups (vault TEXT NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(vault,version));
CREATE INDEX backups_created ON backups(vault,created_at);
