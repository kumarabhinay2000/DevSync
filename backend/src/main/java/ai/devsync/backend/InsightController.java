package ai.devsync.backend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/insights")
public class InsightController {
    private final InsightService service;
    public InsightController(InsightService service) { this.service = service; }

    public record TextInput(@NotBlank @Size(max = 10_000) String text) {}

    @GetMapping("/impact")
    public InsightEngine.Result impact(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam(required = false) String revision, @RequestParam String path) {
        return service.impact(jwt, projectId, revision, path);
    }

    @PostMapping("/issue")
    public InsightEngine.Result issue(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam(required = false) String revision, @Valid @RequestBody TextInput input) {
        return service.issue(jwt, projectId, revision, input.text());
    }

    @GetMapping("/api-flow")
    public InsightEngine.Result apiFlow(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam(required = false) String revision, @RequestParam String route) {
        return service.apiFlow(jwt, projectId, revision, route);
    }

    @GetMapping("/dependencies")
    public InsightEngine.Result dependencies(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        return service.dependencies(jwt, projectId);
    }

    @GetMapping("/compare")
    public InsightEngine.Result compare(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam String from, @RequestParam String to) {
        return service.compare(jwt, projectId, from, to);
    }

    @GetMapping("/freshness")
    public InsightEngine.Freshness freshness(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam String revision, @RequestParam String path, @RequestParam int startLine,
        @RequestParam int endLine) {
        return service.freshness(jwt, projectId, revision, path, startLine, endLine);
    }

    @GetMapping("/tests")
    public InsightEngine.Result tests(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam(required = false) String revision, @RequestParam String path) {
        return service.tests(jwt, projectId, revision, path);
    }

    @GetMapping("/owners")
    public InsightEngine.Result owners(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam(required = false) String revision, @RequestParam String path) {
        return service.owners(jwt, projectId, revision, path);
    }

    @PostMapping("/ci")
    public InsightEngine.Result ci(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestParam(required = false) String revision, @Valid @RequestBody TextInput input) {
        return service.ci(jwt, projectId, revision, input.text());
    }

    @GetMapping("/notes")
    public List<InsightService.Note> notes(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId) {
        return service.notes(jwt, projectId);
    }

    @PostMapping("/notes")
    @ResponseStatus(HttpStatus.CREATED)
    public InsightService.Note createNote(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId,
        @RequestBody InsightService.CreateNote request) {
        return service.createNote(jwt, projectId, request);
    }

    @DeleteMapping("/notes/{noteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteNote(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID projectId, @PathVariable UUID noteId) {
        service.deleteNote(jwt, projectId, noteId);
    }
}
