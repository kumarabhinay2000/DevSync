package ai.devsync.backend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class WorkspaceController {
    private final WorkspaceService service;

    public WorkspaceController(WorkspaceService service) {
        this.service = service;
    }

    public record CreateWorkspace(@NotBlank @Size(max = 120) String name) {}

    @GetMapping("/me")
    public WorkspaceService.Me me(@AuthenticationPrincipal Jwt jwt) {
        return service.me(jwt);
    }

    @GetMapping("/workspaces")
    public WorkspaceService.WorkspacePage list(
        @AuthenticationPrincipal Jwt jwt,
        @RequestParam(required = false) String cursor,
        @RequestParam(defaultValue = "20") int limit
    ) {
        return service.list(jwt, cursor, limit);
    }

    @PostMapping("/workspaces")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceService.Workspace create(
        @AuthenticationPrincipal Jwt jwt,
        @Valid @RequestBody CreateWorkspace request
    ) {
        return service.create(jwt, request.name());
    }
}
