package ai.devsync.backend;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class InsightService {
    private final SourceSnapshotService snapshots;
    private final ProjectService projects;
    private final JdbcTemplate jdbc;

    public InsightService(SourceSnapshotService snapshots, ProjectService projects, JdbcTemplate jdbc) {
        this.snapshots = snapshots;
        this.projects = projects;
        this.jdbc = jdbc;
    }

    public InsightEngine.Result impact(Jwt jwt, UUID projectId, String revision, String path) {
        return InsightEngine.impact(snapshots.load(jwt, projectId, revision), path);
    }

    public InsightEngine.Result issue(Jwt jwt, UUID projectId, String revision, String description) {
        return InsightEngine.issue(snapshots.load(jwt, projectId, revision), description);
    }

    public InsightEngine.Result apiFlow(Jwt jwt, UUID projectId, String revision, String route) {
        return InsightEngine.apiFlow(snapshots.load(jwt, projectId, revision), route);
    }

    public InsightEngine.Result dependencies(Jwt jwt, UUID projectId) {
        var access = projects.requireAccess(jwt, projectId, false);
        String name = jdbc.queryForObject("SELECT name FROM projects WHERE id = ?", String.class, projectId);
        record ProjectRef(UUID id, String name) {}
        var otherProjects = jdbc.query("""
            SELECT p.id, p.name FROM projects p
            JOIN project_memberships pm ON pm.project_id = p.id AND pm.user_id = ?
            JOIN workspace_memberships wm ON wm.workspace_id = p.workspace_id AND wm.user_id = ?
            JOIN source_snapshots s ON s.project_id = p.id
            WHERE p.workspace_id = ? AND p.id <> ? GROUP BY p.id LIMIT 20
            """, (rs, row) -> new ProjectRef(rs.getObject("id", UUID.class), rs.getString("name")),
            access.userId(), access.userId(), access.workspaceId(), projectId);
        var other = new ArrayList<InsightEngine.ProjectSnapshot>();
        for (var candidate : otherProjects) other.add(new InsightEngine.ProjectSnapshot(
            candidate.name(), snapshots.loadAuthorized(candidate.id(), null)));
        return InsightEngine.dependencies(name, other);
    }

    public InsightEngine.Result compare(Jwt jwt, UUID projectId, String from, String to) {
        return InsightEngine.compare(snapshots.load(jwt, projectId, from), snapshots.load(jwt, projectId, to));
    }

    public InsightEngine.Freshness freshness(Jwt jwt, UUID projectId, String revision, String path,
                                              int startLine, int endLine) {
        return InsightEngine.freshness(snapshots.load(jwt, projectId, revision),
            snapshots.load(jwt, projectId, null), path, startLine, endLine);
    }

    public InsightEngine.Result tests(Jwt jwt, UUID projectId, String revision, String path) {
        return InsightEngine.tests(snapshots.load(jwt, projectId, revision), path);
    }

    public InsightEngine.Result owners(Jwt jwt, UUID projectId, String revision, String path) {
        return InsightEngine.owners(snapshots.load(jwt, projectId, revision), path);
    }

    public InsightEngine.Result ci(Jwt jwt, UUID projectId, String revision, String log) {
        return InsightEngine.ci(snapshots.load(jwt, projectId, revision), log);
    }

    public record Note(UUID id, UUID projectId, UUID authorId, String body, String sourceRevision,
                       String sourcePath, Integer sourceLine, Instant createdAt, String citationStatus) {}
    public record CreateNote(String body, String sourceRevision, String sourcePath, Integer sourceLine) {}

    public List<Note> notes(Jwt jwt, UUID projectId) {
        projects.requireAccess(jwt, projectId, false);
        var loaded = jdbc.query("""
            SELECT id, project_id, author_id, body, source_revision, source_path, source_line, created_at
            FROM investigation_notes WHERE project_id = ? ORDER BY created_at DESC, id DESC LIMIT 100
            """, (rs, row) -> note(rs), projectId);
        if (loaded.stream().noneMatch(note -> note.sourceRevision() != null)) return loaded;
        var latest = snapshots.loadAuthorized(projectId, null);
        var byRevision = new HashMap<String, SourceSnapshotService.Snapshot>();
        var result = new ArrayList<Note>();
        for (var note : loaded) {
            if (note.sourceRevision() == null) { result.add(note); continue; }
            var old = byRevision.computeIfAbsent(note.sourceRevision(),
                revision -> snapshots.loadAuthorized(projectId, revision));
            String status = InsightEngine.freshness(old, latest, note.sourcePath(),
                note.sourceLine(), note.sourceLine()).status();
            result.add(new Note(note.id(), note.projectId(), note.authorId(), note.body(),
                note.sourceRevision(), note.sourcePath(), note.sourceLine(), note.createdAt(), status));
        }
        return result;
    }

    @Transactional
    public Note createNote(Jwt jwt, UUID projectId, CreateNote request) {
        var access = projects.requireAccess(jwt, projectId, false);
        if (request == null || request.body() == null || request.body().isBlank() || request.body().length() > 2000)
            throw new IllegalArgumentException("Note must be 1–2000 characters");
        if (request.sourcePath() != null || request.sourceRevision() != null || request.sourceLine() != null) {
            if (request.sourcePath() == null || request.sourceRevision() == null || request.sourceLine() == null)
                throw new IllegalArgumentException("A source reference needs revision, path and line");
            var snapshot = snapshots.loadAuthorized(projectId, request.sourceRevision());
            var file = snapshot.files().stream().filter(f -> f.path().equals(request.sourcePath())).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Source path is not in this revision"));
            if (request.sourceLine() < 1 || request.sourceLine() > file.content().split("\\R", -1).length)
                throw new IllegalArgumentException("Source line is outside the file");
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
            INSERT INTO investigation_notes(id, project_id, author_id, body, source_revision, source_path, source_line)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """, id, projectId, access.userId(), request.body().trim(), request.sourceRevision(),
            request.sourcePath(), request.sourceLine());
        var note = jdbc.queryForObject("""
            SELECT id, project_id, author_id, body, source_revision, source_path, source_line, created_at
            FROM investigation_notes WHERE id = ?
            """, (rs, row) -> note(rs), id);
        return note.sourceRevision() == null ? note : new Note(note.id(), note.projectId(), note.authorId(),
            note.body(), note.sourceRevision(), note.sourcePath(), note.sourceLine(), note.createdAt(), "UNCHANGED");
    }

    @Transactional
    public void deleteNote(Jwt jwt, UUID projectId, UUID noteId) {
        var access = projects.requireAccess(jwt, projectId, false);
        int deleted = jdbc.update("DELETE FROM investigation_notes WHERE id = ? AND project_id = ? AND author_id = ?",
            noteId, projectId, access.userId());
        if (deleted == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private Note note(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Note(rs.getObject("id", UUID.class), rs.getObject("project_id", UUID.class),
            rs.getObject("author_id", UUID.class), rs.getString("body"), rs.getString("source_revision"),
            rs.getString("source_path"), rs.getObject("source_line", Integer.class),
            rs.getTimestamp("created_at").toInstant(), null);
    }
}
