package ai.devsync.backend;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class InsightEngineTest {
    private final UUID projectId = UUID.randomUUID();

    private SourceSnapshotService.Snapshot snapshot(String revision, SourceSnapshotService.SourceFile... files) {
        return new SourceSnapshotService.Snapshot(UUID.randomUUID(), projectId, revision, Instant.now(), List.of(files));
    }

    private SourceSnapshotService.SourceFile source(String path, String content) {
        return new SourceSnapshotService.SourceFile(path, content);
    }

    private SourceSnapshotService.Snapshot first() {
        return snapshot("abcdef1",
            source("src/ProjectController.java", "import ProjectService;\n@RequestMapping(\"/api\")\nclass ProjectController {\n@GetMapping(\"/projects\")\nProject list() { return service.list(); }\n}"),
            source("src/ProjectService.java", "class ProjectService {\nProject list() { requireAccess(); return project; }\n}"),
            source("tests/ProjectServiceTest.java", "class ProjectServiceTest {\nvoid checksProjectAccess() {}\n}"),
            source(".github/CODEOWNERS", "/src/* @backend-team\n/tests/* @qa-team"));
    }

    @Test
    void impactIssueFlowTestsAndOwnersReturnSourceEvidence() {
        var s = first();
        assertEquals("src/ProjectController.java", InsightEngine.impact(s, "src/ProjectService.java").items().getFirst().evidence().path());
        assertFalse(InsightEngine.issue(s, "Project access check broken").items().isEmpty());
        var flow = InsightEngine.apiFlow(s, "/api/projects");
        assertEquals("Route declaration", flow.items().getFirst().label());
        assertTrue(flow.items().stream().anyMatch(i -> i.label().equals("Possible method definition")));
        assertEquals("tests/ProjectServiceTest.java", InsightEngine.tests(s, "src/ProjectService.java").items().getFirst().label());
        assertEquals("@backend-team", InsightEngine.owners(s, "src/ProjectService.java").items().getFirst().label());
    }

    @Test
    void compareFreshnessDependenciesAndCiStayGrounded() {
        var before = first();
        var after = snapshot("abcdef2",
            source("src/ProjectService.java", "// new line\nclass ProjectService {\nProject list() { requireAccess(); return project; }\n}"),
            source("src/NewFile.java", "class NewFile {}"));
        assertTrue(InsightEngine.compare(before, after).items().stream().anyMatch(i -> i.label().equals("src/NewFile.java")));
        assertEquals("MOVED", InsightEngine.freshness(before, after, "src/ProjectService.java", 1, 1).status());
        var other = snapshot("abcdef3", source("src/Client.java", "// calls core-service here"));
        assertEquals("client / src/Client.java", InsightEngine.dependencies("core-service",
            List.of(new InsightEngine.ProjectSnapshot("client", other))).items().getFirst().label());
        assertEquals("tests/ProjectServiceTest.java", InsightEngine.ci(before,
            "Compilation failed: tests/ProjectServiceTest.java:42").items().getFirst().label());
    }

    @Test
    void invalidEvidenceInputsAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> InsightEngine.impact(first(), "../outside"));
        assertThrows(IllegalArgumentException.class, () -> InsightEngine.freshness(first(), first(), "src/ProjectService.java", 0, 1));
        assertThrows(IllegalArgumentException.class, () -> InsightEngine.ci(first(), " "));
    }
}
