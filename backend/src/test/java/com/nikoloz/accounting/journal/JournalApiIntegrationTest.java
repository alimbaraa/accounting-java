package com.nikoloz.accounting.journal;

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

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Same setup as AccountApiIntegrationTest: whole app, real Postgres, real security.
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@ActiveProfiles("test")
class JournalApiIntegrationTest {

    private static final String TODAY = LocalDate.now().toString();

    @Autowired
    private MockMvc mockMvc;

    @Test
    void postWithoutTokenIs401() throws Exception {
        mockMvc.perform(post("/api/journal-entries").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void balancedEntryIs201WithLines() throws Exception {
        String token = registerAndLogin();
        long cash = accountIdByCode(token, "1110");
        long sales = accountIdByCode(token, "6110");

        postEntry(token, TODAY, line(cash, "150.5", null), line(sales, null, "150.50"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.entryDate").value(TODAY))
                .andExpect(jsonPath("$.total").value(150.50))
                .andExpect(jsonPath("$.reversalOfId").isEmpty())
                .andExpect(jsonPath("$.lines.length()").value(2))
                .andExpect(jsonPath("$.lines[0].lineNo").value(1))
                .andExpect(jsonPath("$.lines[0].accountCode").value("1110"))
                .andExpect(jsonPath("$.lines[0].debit").value(150.50))
                .andExpect(jsonPath("$.lines[1].accountCode").value("6110"))
                .andExpect(jsonPath("$.lines[1].credit").value(150.50));
    }

    @Test
    void unbalancedEntryIs400() throws Exception {
        String token = registerAndLogin();
        long cash = accountIdByCode(token, "1110");
        long sales = accountIdByCode(token, "6110");

        postEntry(token, TODAY, line(cash, "100", null), line(sales, null, "90"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Debits (100.00) must equal credits (90.00)."));
    }

    @Test
    void parentAccountIs400() throws Exception {
        String token = registerAndLogin();
        long cashGroup = accountIdByCode(token, "1100");
        long sales = accountIdByCode(token, "6110");

        postEntry(token, TODAY, line(cashGroup, "100", null), line(sales, null, "100"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void futureDateIs400WithFieldError() throws Exception {
        String token = registerAndLogin();
        long cash = accountIdByCode(token, "1110");
        long sales = accountIdByCode(token, "6110");
        String tomorrow = LocalDate.now().plusDays(1).toString();

        postEntry(token, tomorrow, line(cash, "100", null), line(sales, null, "100"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.entryDate").exists());
    }

    @Test
    void anotherUsersAccountIs404() throws Exception {
        String alice = registerAndLogin();
        String bob = registerAndLogin();
        long alicesCash = accountIdByCode(alice, "1110");
        long bobsSales = accountIdByCode(bob, "6110");

        postEntry(bob, TODAY, line(alicesCash, "100", null), line(bobsSales, null, "100"))
                .andExpect(status().isNotFound());
    }

    @Test
    void listIsNewestFirstAndFiltersByDate() throws Exception {
        String token = registerAndLogin();
        long cash = accountIdByCode(token, "1110");
        long sales = accountIdByCode(token, "6110");

        postEntry(token, "2026-01-10", line(cash, "10", null), line(sales, null, "10")).andExpect(status().isCreated());
        postEntry(token, "2026-03-10", line(cash, "30", null), line(sales, null, "30")).andExpect(status().isCreated());
        postEntry(token, "2026-02-10", line(cash, "20", null), line(sales, null, "20")).andExpect(status().isCreated());

        // No filter: all three, newest entry date first.
        mockMvc.perform(get("/api/journal-entries").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].entryDate").value("2026-03-10"))
                .andExpect(jsonPath("$[1].entryDate").value("2026-02-10"))
                .andExpect(jsonPath("$[2].entryDate").value("2026-01-10"))
                .andExpect(jsonPath("$[0].lines.length()").value(2));

        // from/to are inclusive: 2026-02-10 and 2026-03-10 match, January doesn't.
        mockMvc.perform(get("/api/journal-entries")
                        .param("from", "2026-02-10").param("to", "2026-03-10")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[1].total").value(20.00));
    }

    @Test
    void getOneIs200ForOwnerAnd404ForOthers() throws Exception {
        String alice = registerAndLogin();
        String bob = registerAndLogin();
        long cash = accountIdByCode(alice, "1110");
        long sales = accountIdByCode(alice, "6110");

        String created = postEntry(alice, TODAY, line(cash, "75", null), line(sales, null, "75"))
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(created, "$.id")).longValue();

        mockMvc.perform(get("/api/journal-entries/" + id).header("Authorization", "Bearer " + alice))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.lines[0].accountCode").value("1110"));

        // Bob can't see Alice's entry, and can't even tell that it exists.
        mockMvc.perform(get("/api/journal-entries/" + id).header("Authorization", "Bearer " + bob))
                .andExpect(status().isNotFound());

        // Bob's list is empty: Alice's entries never leak into it.
        mockMvc.perform(get("/api/journal-entries").header("Authorization", "Bearer " + bob))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void reverseCreatesMirrorEntryOnlyOnce() throws Exception {
        String token = registerAndLogin();
        long cash = accountIdByCode(token, "1110");
        long sales = accountIdByCode(token, "6110");
        long id = createdId(postEntry(token, TODAY, line(cash, "80", null), line(sales, null, "80")));

        // First reverse: 201, a new entry pointing back to the original, sides swapped.
        String reversal = reverse(token, id)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.reversalOfId").value(id))
                .andExpect(jsonPath("$.lines[0].accountCode").value("1110"))
                .andExpect(jsonPath("$.lines[0].credit").value(80.00))
                .andExpect(jsonPath("$.lines[1].accountCode").value("6110"))
                .andExpect(jsonPath("$.lines[1].debit").value(80.00))
                .andReturn().getResponse().getContentAsString();
        long reversalId = ((Number) JsonPath.read(reversal, "$.id")).longValue();

        // Second reverse of the same entry: 409.
        reverse(token, id).andExpect(status().isConflict());
        // Reversing the reversal: 409.
        reverse(token, reversalId).andExpect(status().isConflict());
        // Both entries are still there: nothing was deleted.
        mockMvc.perform(get("/api/journal-entries").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void reversingAnotherUsersEntryIs404() throws Exception {
        String alice = registerAndLogin();
        String bob = registerAndLogin();
        long cash = accountIdByCode(alice, "1110");
        long sales = accountIdByCode(alice, "6110");
        long id = createdId(postEntry(alice, TODAY, line(cash, "10", null), line(sales, null, "10")));

        reverse(bob, id).andExpect(status().isNotFound());
    }

    @Test
    void accountWithLinesCantGetSubAccounts() throws Exception {
        String token = registerAndLogin();
        long cash = accountIdByCode(token, "1110");
        long sales = accountIdByCode(token, "6110");
        postEntry(token, TODAY, line(cash, "5", null), line(sales, null, "5")).andExpect(status().isCreated());

        // 1110 now holds a posting, so hanging "1110 0001" under it must be refused.
        mockMvc.perform(post("/api/accounts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"parentId": %d, "nameEn": "TBC Bank", "nameKa": "თიბისი"}
                                """.formatted(cash)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Account 1110 already has journal entries, so it can't get sub-accounts."));
    }

    // ---------- helpers ----------

    private ResultActions reverse(String token, long id) throws Exception {
        return mockMvc.perform(post("/api/journal-entries/" + id + "/reverse")
                .header("Authorization", "Bearer " + token));
    }

    private static long createdId(ResultActions created) throws Exception {
        String body = created.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private ResultActions postEntry(String token, String date, String... lines) throws Exception {
        String body = """
                {"entryDate": "%s", "description": "Test entry", "lines": [%s]}
                """.formatted(date, String.join(",", lines));
        return mockMvc.perform(post("/api/journal-entries")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    // Builds one line as JSON; a null side is left out of the JSON entirely.
    private static String line(long accountId, String debit, String credit) {
        return debit != null
                ? """
                  {"accountId": %d, "debit": %s}""".formatted(accountId, debit)
                : """
                  {"accountId": %d, "credit": %s}""".formatted(accountId, credit);
    }

    // Same two helpers as in AccountApiIntegrationTest.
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
}
