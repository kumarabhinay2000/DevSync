package ai.devsync.backend;

import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/projects")
public class ProjectController {
    private final ProjectService service;

    public ProjectController(ProjectService service) {
        this.service = service;
    }

    public record CreateSourceProject(@NotBlank @Size(max = 120) String name) {}

    @PostMapping("/source-projects")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectService.Project createSourceProject(@AuthenticationPrincipal Jwt jwt,
        @PathVariable UUID workspaceId, @Valid @RequestBody CreateSourceProject request) {
        return service.createSourceProject(jwt, workspaceId, request.name());
    }

    @GetMapping
    public ProjectService.ProjectPage list(
        @AuthenticationPrincipal Jwt jwt,
        @PathVariable UUID workspaceId,
        @RequestParam(required = false) String cursor,
        @RequestParam(defaultValue = "20") int limit
    ) {
        return service.list(jwt, workspaceId, cursor, limit);
    }
}
