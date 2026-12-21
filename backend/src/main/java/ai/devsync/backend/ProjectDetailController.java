package ai.devsync.backend;

import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/projects/{projectId}")
public class ProjectDetailController {
    private final ProjectService service;
    public ProjectDetailController(ProjectService service) { this.service = service; }

    @GetMapping
    public ProjectService.Project get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        return service.get(jwt, projectId);
    }
}
