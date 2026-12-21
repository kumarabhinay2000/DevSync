CREATE TABLE projects (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL REFERENCES workspaces(id),
    name VARCHAR(120) NOT NULL,
    repository_external_id VARCHAR(255) NOT NULL,
    default_branch VARCHAR(255) NOT NULL,
    active_generation_id UUID,
    desired_generation_id UUID
);

CREATE TABLE project_memberships (
    project_id UUID NOT NULL REFERENCES projects(id),
    user_id UUID NOT NULL REFERENCES app_users(id),
    role VARCHAR(16) NOT NULL,
    PRIMARY KEY (project_id, user_id)
);

CREATE INDEX projects_workspace_idx ON projects(workspace_id);
CREATE INDEX project_memberships_user_idx ON project_memberships(user_id);
