package com.nikoloz.accounting.account;

import com.jayway.jsonpath.JsonPath;
import com.nikoloz.accounting.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Whole app + real Postgres (Testcontainers). Requests go through the real
// security filters, controllers, services and database, but without a network port.
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@ActiveProfiles("test")
class AccountApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;   // sends fake HTTP requests straight into Spring

    @Test
    void listWithoutTokenIs401() throws Exception {
        mockMvc.perform(get("/api/accounts"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void newUserSeesTheirSeededChart() throws Exception {
        String token = registerAndLogin();

        mockMvc.perform(get("/api/accounts").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(206))
                .andExpect(jsonPath("$[0].code").value("1000"))
                .andExpect(jsonPath("$[0].parentId").isEmpty())
                .andExpect(jsonPath("$[0].system").value(true));
    }

    @Test
    void createGeneratesSequentialCodes() throws Exception {
        String token = registerAndLogin();
        long cash1110 = accountIdByCode(token, "1110");

        createAccount(token, cash1110, "TBC Bank GEL", "თიბისი ბანკი ლარი")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("1110 0001"))
                .andExpect(jsonPath("$.type").value("ASSET"))
                .andExpect(jsonPath("$.system").value(false));

        createAccount(token, cash1110, "Bank of Georgia GEL", "საქართველოს ბანკი ლარი")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("1110 0002"));

        // The new accounts now show up in the list: 206 + 2.
        mockMvc.perform(get("/api/accounts").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.length()").value(208));
    }

    @Test
    void duplicateSiblingNameIs409() throws Exception {
        String token = registerAndLogin();
        long cash1110 = accountIdByCode(token, "1110");

        createAccount(token, cash1110, "TBC Bank GEL", "თიბისი").andExpect(status().isCreated());
        createAccount(token, cash1110, "tbc bank gel", "სხვა").andExpect(status().isConflict());
    }

    @Test
    void anotherUsersAccountIs404NotForbidden() throws Exception {
        String alice = registerAndLogin();
        String bob = registerAndLogin();
        long alices1110 = accountIdByCode(alice, "1110");

        // Bob tries to hang an account under Alice's 1110: it must look like it doesn't exist.
        createAccount(bob, alices1110, "Sneaky", "ეშმაკური")
                .andExpect(status().isNotFound());
    }

    @Test
    void blankNameIs400WithFieldError() throws Exception {
        String token = registerAndLogin();
        long cash1110 = accountIdByCode(token, "1110");

        createAccount(token, cash1110, "   ", "ტესტი")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.nameEn").value("must not be blank"));
    }

    // ---------- helpers ----------

    // Every test gets its own brand-new user, so tests never see each other's data.
    private String registerAndLogin() throws Exception {
        String email = "user-" + UUID.randomUUID() + "@test.com";
        String body = """
                {"email": "%s", "password": "password123"}
                """.formatted(email);

        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());

        String response = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }

    private long accountIdByCode(String token, String code) throws Exception {
        String response = mockMvc.perform(get("/api/accounts").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(response, "$[?(@.code == '" + code + "')].id");
        return ids.get(0).longValue();
    }

    private ResultActions createAccount(
            String token, long parentId, String nameEn, String nameKa) throws Exception {
        String body = """
                {"parentId": %d, "nameEn": "%s", "nameKa": "%s"}
                """.formatted(parentId, nameEn, nameKa);
        return mockMvc.perform(post("/api/accounts")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
