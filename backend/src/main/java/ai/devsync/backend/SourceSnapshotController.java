package ai.devsync.backend;

import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/source-snapshots")
public class SourceSnapshotController {
    private final SourceSnapshotService service;

    public SourceSnapshotController(SourceSnapshotService service) { this.service = service; }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SourceSnapshotService.SnapshotSummary upload(@AuthenticationPrincipal Jwt jwt,
        @PathVariable UUID projectId, @RequestBody SourceSnapshotService.Upload upload) {
        return service.upload(jwt, projectId, upload);
    }

    @GetMapping
    public List<SourceSnapshotService.SnapshotSummary> list(@AuthenticationPrincipal Jwt jwt,
        @PathVariable UUID projectId) {
        return service.list(jwt, projectId);
    }

    @GetMapping("/files")
    public List<String> files(@AuthenticationPrincipal Jwt jwt,
        @PathVariable UUID projectId, @RequestParam(required = false) String revision) {
        return service.load(jwt, projectId, revision).files().stream()
            .map(SourceSnapshotService.SourceFile::path).toList();
    }
}
