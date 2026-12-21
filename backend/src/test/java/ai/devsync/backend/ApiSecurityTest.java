package ai.devsync.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class ApiSecurityTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    @Test
    void healthIsPublic() throws Exception {
        mvc.perform(get("/api/v1/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("up"));
    }

    @Test
    void protectedApiRequiresBearerToken() throws Exception {
        mvc.perform(get("/api/v1/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void meReturnsAuthenticatedIdentityAndMemberships() throws Exception {
        mvc.perform(get("/api/v1/me")
                .with(jwt().jwt(token -> token.subject("identity-user").claim("name", "Developer"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").exists())
            .andExpect(jsonPath("$.displayName").value("Developer"))
            .andExpect(jsonPath("$.memberships.length()").value(0));
    }

    @Test
    void createsWorkspaceAndKeepsItPrivateToItsOwner() throws Exception {
        mvc.perform(post("/api/v1/workspaces")
                .with(jwt().jwt(token -> token.subject("owner-a")))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Engineering\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("Engineering"));

        mvc.perform(get("/api/v1/workspaces")
                .with(jwt().jwt(token -> token.subject("owner-a"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].name").value("Engineering"));

        mvc.perform(get("/api/v1/workspaces")
                .with(jwt().jwt(token -> token.subject("other-user"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void rejectsInvalidWorkspaceName() throws Exception {
        mvc.perform(post("/api/v1/workspaces")
                .with(jwt().jwt(token -> token.subject("owner-b")))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\"}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidWorkspacePageLimit() throws Exception {
        mvc.perform(get("/api/v1/workspaces?limit=101")
                .with(jwt().jwt(token -> token.subject("owner-c"))))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.title").value("Invalid request"));
    }

    @Test
    void listsOnlyGrantedProjectsAndHidesOtherWorkspaces() throws Exception {
        mvc.perform(post("/api/v1/workspaces")
            .with(jwt().jwt(token -> token.subject("project-owner")))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"name\":\"Project workspace\"}"))
            .andExpect(status().isCreated());
        UUID workspaceId = jdbc.queryForObject(
            "SELECT id FROM workspaces WHERE name = ?", UUID.class, "Project workspace");
        UUID ownerId = jdbc.queryForObject(
            "SELECT id FROM app_users WHERE subject = ?", UUID.class, "project-owner");
        UUID projectId = UUID.randomUUID();
        jdbc.update("INSERT INTO projects(id, workspace_id, name, repository_external_id, default_branch) VALUES (?, ?, ?, ?, ?)",
            projectId, workspaceId, "service", "github:123", "main");
        jdbc.update("INSERT INTO project_memberships(project_id, user_id, role) VALUES (?, ?, ?)",
            projectId, ownerId, "OWNER");

        mvc.perform(get("/api/v1/workspaces/{id}/projects", workspaceId)
                .with(jwt().jwt(token -> token.subject("project-owner"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].name").value("service"))
            .andExpect(jsonPath("$.items[0].repositoryExternalId").value("github:123"));

        mvc.perform(get("/api/v1/workspaces/{id}/projects", workspaceId)
                .with(jwt().jwt(token -> token.subject("other-project-user"))))
            .andExpect(status().isNotFound());
    }
}
