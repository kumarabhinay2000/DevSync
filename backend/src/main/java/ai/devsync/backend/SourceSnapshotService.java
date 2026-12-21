package ai.devsync.backend;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SourceSnapshotService {
    private static final Set<String> SOURCE_EXTENSIONS = Set.of("java", "py", "ts", "tsx", "js", "jsx",
        "md", "json", "xml", "yml", "yaml", "sql", "kt", "go", "rs", "cs", "html", "css");
    private final JdbcTemplate jdbc;
    private final ProjectService projects;

    public SourceSnapshotService(JdbcTemplate jdbc, ProjectService projects) {
        this.jdbc = jdbc;
        this.projects = projects;
    }

    public record SourceFile(String path, String content) {}
    public record Upload(String revision, List<SourceFile> files) {}
    public record Snapshot(UUID id, UUID projectId, String revision, Instant createdAt, List<SourceFile> files) {}
    public record SnapshotSummary(String revision, Instant createdAt, int fileCount) {}

    @Transactional
    public SnapshotSummary upload(Jwt jwt, UUID projectId, Upload upload) {
        projects.requireAccess(jwt, projectId, true);
        String externalId = jdbc.queryForObject("SELECT repository_external_id FROM projects WHERE id = ?", String.class, projectId);
        if (!externalId.startsWith("snapshot:")) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        validate(upload);
        UUID id = UUID.randomUUID();
        try {
            jdbc.update("INSERT INTO source_snapshots(id, project_id, revision) VALUES (?, ?, ?)",
                id, projectId, upload.revision());
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This revision already exists");
        }
        for (SourceFile file : upload.files()) {
            jdbc.update("INSERT INTO source_files(snapshot_id, path, content) VALUES (?, ?, ?)", id, file.path(), file.content());
        }
        return summary(id);
    }

    public List<SnapshotSummary> list(Jwt jwt, UUID projectId) {
        projects.requireAccess(jwt, projectId, false);
        return jdbc.query("""
            SELECT s.revision, s.created_at, COUNT(f.path) AS file_count FROM source_snapshots s
            LEFT JOIN source_files f ON f.snapshot_id = s.id
            WHERE s.project_id = ? GROUP BY s.id, s.revision, s.created_at
            ORDER BY s.created_at DESC, s.id DESC LIMIT 30
            """, (rs, row) -> new SnapshotSummary(rs.getString("revision"),
                rs.getTimestamp("created_at").toInstant(), rs.getInt("file_count")), projectId);
    }

    public Snapshot load(Jwt jwt, UUID projectId, String revision) {
        projects.requireAccess(jwt, projectId, false);
        return loadAuthorized(projectId, revision);
    }

    Snapshot loadAuthorized(UUID projectId, String revision) {
        var ids = revision == null || revision.isBlank()
            ? jdbc.query("SELECT id FROM source_snapshots WHERE project_id = ? ORDER BY created_at DESC, id DESC LIMIT 1",
                (rs, row) -> rs.getObject("id", UUID.class), projectId)
            : jdbc.query("SELECT id FROM source_snapshots WHERE project_id = ? AND revision = ?",
                (rs, row) -> rs.getObject("id", UUID.class), projectId, revision);
        if (ids.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Source snapshot unavailable");
        UUID id = ids.getFirst();
        var meta = jdbc.queryForObject("SELECT revision, created_at FROM source_snapshots WHERE id = ?",
            (rs, row) -> new SnapshotSummary(rs.getString("revision"),
                rs.getTimestamp("created_at").toInstant(), 0), id);
        var files = jdbc.query("SELECT path, content FROM source_files WHERE snapshot_id = ? ORDER BY path",
            (rs, row) -> new SourceFile(rs.getString("path"), rs.getString("content")), id);
        return new Snapshot(id, projectId, meta.revision(), meta.createdAt(), files);
    }

    private SnapshotSummary summary(UUID id) {
        return jdbc.queryForObject("""
            SELECT s.revision, s.created_at, COUNT(f.path) AS file_count FROM source_snapshots s
            LEFT JOIN source_files f ON f.snapshot_id = s.id WHERE s.id = ?
            GROUP BY s.id, s.revision, s.created_at
            """, (rs, row) -> new SnapshotSummary(rs.getString("revision"),
                rs.getTimestamp("created_at").toInstant(), rs.getInt("file_count")), id);
    }

    private void validate(Upload upload) {
        if (upload == null || upload.revision() == null || !upload.revision().matches("[a-fA-F0-9]{7,64}"))
            throw new IllegalArgumentException("revision must be 7–64 hexadecimal characters");
        if (upload.files() == null || upload.files().isEmpty() || upload.files().size() > 100)
            throw new IllegalArgumentException("Provide 1–100 source files");
        var seen = new HashSet<String>();
        int total = 0;
        for (SourceFile file : upload.files()) {
            if (file == null || file.path() == null || file.content() == null)
                throw new IllegalArgumentException("Each file needs a path and content");
            String path = file.path();
            if (path.isBlank() || path.length() > 512 || path.startsWith("/") || path.contains("\\")
                || path.chars().anyMatch(c -> c < 32) || List.of(path.split("/", -1)).stream()
                    .anyMatch(part -> part.isBlank() || part.equals(".") || part.equals("..")))
                throw new IllegalArgumentException("Invalid relative source path");
            if (!seen.add(path)) throw new IllegalArgumentException("Duplicate source path");
            String lower = path.toLowerCase(Locale.ROOT);
            if (List.of(lower.split("/")).stream().anyMatch(part -> Set.of(".git", "node_modules", "target",
                    "dist", "build", "venv", ".venv").contains(part))
                || lower.endsWith("/.env") || lower.equals(".env") || lower.endsWith(".pem")
                || lower.endsWith(".key") || lower.endsWith(".p12") || lower.endsWith(".pfx"))
                throw new IllegalArgumentException("Generated, secret or key files are not accepted");
            String fileName = path.substring(path.lastIndexOf('/') + 1);
            int dot = fileName.lastIndexOf('.');
            if (!fileName.equals("CODEOWNERS") &&
                (dot < 0 || !SOURCE_EXTENSIONS.contains(fileName.substring(dot + 1).toLowerCase(Locale.ROOT))))
                throw new IllegalArgumentException("Unsupported source file type");
            if (file.content().indexOf('\0') >= 0) throw new IllegalArgumentException("Binary source is not accepted");
            int size = file.content().getBytes(StandardCharsets.UTF_8).length;
            if (size > 64 * 1024) throw new IllegalArgumentException("A source file exceeds 64 KiB");
            total += size;
            if (total > 240 * 1024) throw new IllegalArgumentException("Snapshot exceeds 240 KiB");
        }
    }
}
