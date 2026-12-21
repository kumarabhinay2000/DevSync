package ai.devsync.backend;

import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class WorkspaceService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate insertTransaction;

    public WorkspaceService(JdbcTemplate jdbc, PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc;
        this.insertTransaction = new TransactionTemplate(transactionManager);
        this.insertTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public record Membership(UUID workspaceId, String role) {}
    public record Me(UUID id, String displayName, List<Membership> memberships) {}
    public record Workspace(UUID id, String name) {}
    public record WorkspacePage(List<Workspace> items, String nextCursor) {}

    @Transactional
    public Me me(Jwt jwt) {
        var userId = currentUser(jwt);
        var name = displayName(jwt);
        var memberships = jdbc.query(
            "SELECT workspace_id, role FROM workspace_memberships WHERE user_id = ? ORDER BY workspace_id",
            (rs, row) -> new Membership(rs.getObject("workspace_id", UUID.class), rs.getString("role")),
            userId
        );
        return new Me(userId, name, memberships);
    }

    @Transactional
    public Workspace create(Jwt jwt, String name) {
        var userId = currentUser(jwt);
        var workspace = new Workspace(UUID.randomUUID(), name.trim());
        jdbc.update("INSERT INTO workspaces(id, name) VALUES (?, ?)", workspace.id(), workspace.name());
        jdbc.update("INSERT INTO workspace_memberships(workspace_id, user_id, role) VALUES (?, ?, 'OWNER')",
            workspace.id(), userId);
        return workspace;
    }

    @Transactional
    public WorkspacePage list(Jwt jwt, String cursor, int limit) {
        var userId = currentUser(jwt);
        if (limit < 1 || limit > 100) throw new IllegalArgumentException("limit must be between 1 and 100");
        UUID after = cursor == null || cursor.isBlank() ? new UUID(0, 0) : UUID.fromString(cursor);
        var items = jdbc.query("""
                SELECT w.id, w.name FROM workspaces w
                JOIN workspace_memberships m ON m.workspace_id = w.id
                WHERE m.user_id = ? AND w.id > ? ORDER BY w.id LIMIT ?
                """,
            (rs, row) -> new Workspace(rs.getObject("id", UUID.class), rs.getString("name")),
            userId, after, limit + 1);
        var page = items.size() > limit ? items.subList(0, limit) : items;
        var next = items.size() > limit ? page.getLast().id().toString() : null;
        return new WorkspacePage(page, next);
    }

    private UUID currentUser(Jwt jwt) {
        var subject = jwt.getSubject();
        if (subject == null || subject.isBlank()) throw new IllegalArgumentException("Token subject is required");
        var found = jdbc.query("SELECT id FROM app_users WHERE subject = ?",
            (rs, row) -> rs.getObject("id", UUID.class), subject);
        if (!found.isEmpty()) return found.getFirst();
        var id = UUID.randomUUID();
        try {
            insertTransaction.executeWithoutResult(status -> jdbc.update(
                "INSERT INTO app_users(id, subject, display_name) VALUES (?, ?, ?)",
                id, subject, displayName(jwt)));
        } catch (DuplicateKeyException ignored) {
            // Another request created the same subject while this one was starting.
        }
        return jdbc.queryForObject("SELECT id FROM app_users WHERE subject = ?", UUID.class, subject);
    }

    private String displayName(Jwt jwt) {
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = jwt.getClaimAsString("preferred_username");
        return name == null || name.isBlank() ? jwt.getSubject() : name;
    }
}
