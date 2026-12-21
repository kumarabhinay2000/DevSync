CREATE TABLE source_snapshots (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id),
    revision VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, revision)
);

CREATE TABLE source_files (
    snapshot_id UUID NOT NULL REFERENCES source_snapshots(id) ON DELETE CASCADE,
    path VARCHAR(512) NOT NULL,
    content TEXT NOT NULL,
    PRIMARY KEY (snapshot_id, path)
);

CREATE INDEX source_snapshots_project_time_idx ON source_snapshots(project_id, created_at DESC);

CREATE TABLE investigation_notes (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id),
    author_id UUID NOT NULL REFERENCES app_users(id),
    body VARCHAR(2000) NOT NULL,
    source_revision VARCHAR(64),
    source_path VARCHAR(512),
    source_line INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX investigation_notes_project_time_idx ON investigation_notes(project_id, created_at DESC);
