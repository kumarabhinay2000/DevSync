package ai.devsync.backend;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class InsightApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private MockHttpServletRequestBuilder as(String subject, MockHttpServletRequestBuilder request) {
        return request.with(jwt().jwt(token -> token.subject(subject)));
    }

    private String body(Object value) throws Exception { return json.writeValueAsString(value); }

    private UUID createWorkspace(String subject) throws Exception {
        String response = mvc.perform(as(subject, post("/api/v1/workspaces"))
                .contentType(MediaType.APPLICATION_JSON).content(body(Map.of("name", "Insights workspace"))))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(json.readTree(response).get("id").asText());
    }

    private UUID createProject(String subject, UUID workspace, String name) throws Exception {
        String response = mvc.perform(as(subject, post("/api/v1/workspaces/{id}/projects/source-projects", workspace))
                .contentType(MediaType.APPLICATION_JSON).content(body(Map.of("name", name))))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(json.readTree(response).get("id").asText());
    }

    private void upload(String subject, UUID project, String revision, List<Map<String, String>> files) throws Exception {
        mvc.perform(as(subject, post("/api/v1/projects/{id}/source-snapshots", project))
                .contentType(MediaType.APPLICATION_JSON).content(body(Map.of("revision", revision, "files", files))))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.fileCount").value(files.size()));
    }

    private Map<String, String> file(String path, String content) { return Map.of("path", path, "content", content); }

    @Test
    void allTenInsightsAreBackedByAuthorizedSnapshots() throws Exception {
        String owner = "insight-owner";
        UUID workspace = createWorkspace(owner);
        UUID project = createProject(owner, workspace, "core-service");
        mvc.perform(as(owner, get("/api/v1/projects/{id}", project)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("core-service"));
        upload(owner, project, "abcdef1", List.of(
            file("src/ProjectController.java", "import ProjectService;\n@RequestMapping(\"/api\")\nclass ProjectController {\n@GetMapping(\"/projects\")\nProject list(){return service.list();}\n}"),
            file("src/ProjectService.java", "class ProjectService {\nProject list(){requireAccess(); return project;}\n}"),
            file("tests/ProjectServiceTest.java", "class ProjectServiceTest {\nvoid checksProjectAccess(){}\n}"),
            file(".github/CODEOWNERS", "/src/* @backend-team")));
        upload(owner, project, "abcdef2", List.of(
            file("src/ProjectController.java", "import ProjectService;\n@RequestMapping(\"/api\")\nclass ProjectController {\n@GetMapping(\"/projects\")\nProject list(){return service.list();}\n}"),
            file("src/ProjectService.java", "// changed\nclass ProjectService {\nProject list(){requireAccess(); return project;}\n}"),
            file("tests/ProjectServiceTest.java", "class ProjectServiceTest {\nvoid checksProjectAccess(){}\n}"),
            file(".github/CODEOWNERS", "/src/* @backend-team")));
        UUID client = createProject(owner, workspace, "client");
        upload(owner, client, "abcdef3", List.of(file("src/Client.ts", "// calls core-service")));
        String base = "/api/v1/projects/" + project + "/insights";

        mvc.perform(as(owner, get(base + "/impact").param("path", "src/ProjectService.java")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].evidence.path").exists());
        mvc.perform(as(owner, post(base + "/issue")).contentType(MediaType.APPLICATION_JSON)
            .content(body(Map.of("text", "Project access broken"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].evidence.revision").value("abcdef2"));
        mvc.perform(as(owner, get(base + "/api-flow").param("route", "/api/projects")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].label").value("Route declaration"));
        mvc.perform(as(owner, get(base + "/dependencies")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].label").value("client / src/Client.ts"));
        mvc.perform(as(owner, get(base + "/compare").param("from", "abcdef1").param("to", "abcdef2")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].label").value("src/ProjectService.java"));
        mvc.perform(as(owner, get(base + "/freshness").param("revision", "abcdef1")
            .param("path", "src/ProjectService.java").param("startLine", "1").param("endLine", "1")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("MOVED"));
        mvc.perform(as(owner, get(base + "/tests").param("path", "src/ProjectService.java")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].label").value("tests/ProjectServiceTest.java"));
        mvc.perform(as(owner, get(base + "/owners").param("path", "src/ProjectService.java")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].label").value("@backend-team"));
        mvc.perform(as(owner, post(base + "/ci")).contentType(MediaType.APPLICATION_JSON)
            .content(body(Map.of("text", "tests/ProjectServiceTest.java:42 failed"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].label").value("tests/ProjectServiceTest.java"));
        String note = mvc.perform(as(owner, post(base + "/notes")).contentType(MediaType.APPLICATION_JSON)
            .content(body(Map.of("body", "Inspect the access check", "sourceRevision", "abcdef1",
                "sourcePath", "src/ProjectService.java", "sourceLine", 1))))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.body").value("Inspect the access check"))
            .andReturn().getResponse().getContentAsString();
        UUID noteId = UUID.fromString(json.readTree(note).get("id").asText());
        mvc.perform(as(owner, get(base + "/notes"))).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(noteId.toString()))
            .andExpect(jsonPath("$[0].citationStatus").value("MOVED"));
        mvc.perform(as(owner, delete(base + "/notes/{id}", noteId))).andExpect(status().isNoContent());
    }

    @Test
    void hidesInsightsAndRejectsInvalidSourceUpload() throws Exception {
        String owner = "insight-private-owner";
        UUID workspace = createWorkspace(owner);
        UUID project = createProject(owner, workspace, "private-source");
        mvc.perform(as("ungranted-user", get("/api/v1/projects/{id}/insights/notes", project)))
            .andExpect(status().isNotFound());
        mvc.perform(as(owner, post("/api/v1/projects/{id}/source-snapshots", project))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(Map.of("revision", "abcdef1", "files", List.of(file("../secret", "bad"))))))
            .andExpect(status().isBadRequest());
        mvc.perform(as(owner, post("/api/v1/projects/{id}/source-snapshots", project))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(Map.of("revision", "abcdef1", "files", List.of(file(".env", "PASSWORD=secret"))))))
            .andExpect(status().isBadRequest());
    }
}
