package ai.devsync.backend;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectService {
    private final JdbcTemplate jdbc;
    private final WorkspaceService workspaces;

    public ProjectService(JdbcTemplate jdbc, WorkspaceService workspaces) {
        this.jdbc = jdbc;
        this.workspaces = workspaces;
    }

    public record Project(UUID id, UUID workspaceId, String name, String repositoryExternalId,
                          String defaultBranch, UUID activeGenerationId, UUID desiredGenerationId) {}
    public record ProjectPage(List<Project> items, String nextCursor) {}

    /** A source project accepts snapshots uploaded by a workspace owner or administrator. */
    @Transactional
    public Project createSourceProject(Jwt jwt, UUID workspaceId, String name) {
        UUID userId = workspaces.me(jwt).id();
        String role = jdbc.query("SELECT role FROM workspace_memberships WHERE workspace_id = ? AND user_id = ?",
            (rs, row) -> rs.getString("role"), workspaceId, userId).stream().findFirst().orElse(null);
        if (role == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if (!role.equals("OWNER") && !role.equals("ADMIN")) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        String cleanName = name == null ? "" : name.trim();
        if (cleanName.isBlank() || cleanName.length() > 120) throw new IllegalArgumentException("name must be 1–120 characters");
        UUID id = UUID.randomUUID();
        Project project = new Project(id, workspaceId, cleanName, "snapshot:" + id, "uploaded", null, null);
        jdbc.update("INSERT INTO projects(id, workspace_id, name, repository_external_id, default_branch) VALUES (?, ?, ?, ?, ?)",
            id, workspaceId, cleanName, project.repositoryExternalId(), project.defaultBranch());
        jdbc.update("INSERT INTO project_memberships(project_id, user_id, role) VALUES (?, ?, 'OWNER')", id, userId);
        return project;
    }

    public record ProjectAccess(UUID projectId, UUID workspaceId, UUID userId, String role) {}

    public ProjectAccess requireAccess(Jwt jwt, UUID projectId, boolean write) {
        UUID userId = workspaces.me(jwt).id();
        var access = jdbc.query("""
                SELECT p.workspace_id, pm.role FROM projects p
                JOIN project_memberships pm ON pm.project_id = p.id AND pm.user_id = ?
                JOIN workspace_memberships wm ON wm.workspace_id = p.workspace_id AND wm.user_id = ?
                WHERE p.id = ?
                """, (rs, row) -> new ProjectAccess(projectId,
                    rs.getObject("workspace_id", UUID.class), userId, rs.getString("role")),
            userId, userId, projectId).stream().findFirst().orElse(null);
        if (access == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if (write && !access.role().equals("OWNER") && !access.role().equals("MAINTAINER"))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return access;
    }

    public Project get(Jwt jwt, UUID projectId) {
        requireAccess(jwt, projectId, false);
        return jdbc.queryForObject("""
            SELECT id, workspace_id, name, repository_external_id, default_branch,
                   active_generation_id, desired_generation_id FROM projects WHERE id = ?
            """, (rs, row) -> new Project(rs.getObject("id", UUID.class),
                rs.getObject("workspace_id", UUID.class), rs.getString("name"),
                rs.getString("repository_external_id"), rs.getString("default_branch"),
                rs.getObject("active_generation_id", UUID.class),
                rs.getObject("desired_generation_id", UUID.class)), projectId);
    }

    public ProjectPage list(Jwt jwt, UUID workspaceId, String cursor, int limit) {
        if (limit < 1 || limit > 100) throw new IllegalArgumentException("limit must be between 1 and 100");
        UUID userId = workspaces.me(jwt).id();
        Integer membership = jdbc.queryForObject(
            "SELECT COUNT(*) FROM workspace_memberships WHERE workspace_id = ? AND user_id = ?",
            Integer.class, workspaceId, userId);
        if (membership == null || membership == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        UUID after = cursor == null || cursor.isBlank() ? new UUID(0, 0) : UUID.fromString(cursor);
        var projects = jdbc.query("""
                SELECT p.id, p.workspace_id, p.name, p.repository_external_id, p.default_branch,
                       p.active_generation_id, p.desired_generation_id
                FROM projects p
                JOIN project_memberships pm ON pm.project_id = p.id
                JOIN workspace_memberships wm ON wm.workspace_id = p.workspace_id AND wm.user_id = pm.user_id
                WHERE p.workspace_id = ? AND pm.user_id = ? AND p.id > ?
                ORDER BY p.id LIMIT ?
                """,
            (rs, row) -> new Project(
                rs.getObject("id", UUID.class), rs.getObject("workspace_id", UUID.class),
                rs.getString("name"), rs.getString("repository_external_id"),
                rs.getString("default_branch"), rs.getObject("active_generation_id", UUID.class),
                rs.getObject("desired_generation_id", UUID.class)),
            workspaceId, userId, after, limit + 1);
        var page = projects.size() > limit ? projects.subList(0, limit) : projects;
        return new ProjectPage(page, projects.size() > limit ? page.getLast().id().toString() : null);
    }
}
