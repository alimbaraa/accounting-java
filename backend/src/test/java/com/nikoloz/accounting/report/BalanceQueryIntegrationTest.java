package com.nikoloz.accounting.report;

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

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Real Postgres, because the recursive CTE is Postgres SQL and must be tested against it.
// Entries are posted through the real API; then we call BalanceQuery directly.
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@ActiveProfiles("test")
class BalanceQueryIntegrationTest {

    private static final LocalDate TODAY = LocalDate.now();
    private static final LocalDate TEN_DAYS_AGO = TODAY.minusDays(10);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private BalanceQuery balanceQuery;

    @Test
    void leafTotalsRollUpToEveryParent() throws Exception {
        User user = postTwoEntries();

        Map<Long, DebitCredit> totals = balanceQuery.rolledUpTotals(user.id, null, TODAY);

        // 1110 got Dr 100 and Cr 30, and so did its parent 1100 and grandparent 1000.
        for (String code : List.of("1110", "1100", "1000")) {
            assertTotals(totals.get(user.account(code)), "100.00", "30.00");
        }
        assertTotals(totals.get(user.account("6000")), "0.00", "100.00");
        assertTotals(totals.get(user.account("7000")), "30.00", "0.00");
        // An account with no lines is missing from the map.
        assertThat(totals).doesNotContainKey(user.account("2000"));
    }

    @Test
    void dateRangeFiltersEntries() throws Exception {
        User user = postTwoEntries();

        // Only the old entry (Dr 1110 100 / Cr 6110 100).
        Map<Long, DebitCredit> untilYesterday = balanceQuery.rolledUpTotals(user.id, null, TODAY.minusDays(1));
        assertTotals(untilYesterday.get(user.account("1110")), "100.00", "0.00");
        assertThat(untilYesterday).doesNotContainKey(user.account("7420"));

        // Only today's entry (Dr 7420 30 / Cr 1110 30).
        Map<Long, DebitCredit> lastFiveDays = balanceQuery.rolledUpTotals(user.id, TODAY.minusDays(5), TODAY);
        assertTotals(lastFiveDays.get(user.account("1110")), "0.00", "30.00");
        assertThat(lastFiveDays).doesNotContainKey(user.account("6110"));
    }

    @Test
    void otherUsersEntriesAreNotCounted() throws Exception {
        User user = postTwoEntries();
        postTwoEntries(); // a second user with the same activity

        Map<Long, DebitCredit> totals = balanceQuery.rolledUpTotals(user.id, null, TODAY);
        assertTotals(totals.get(user.account("1000")), "100.00", "30.00");
    }

    // Registers a fresh user and posts:
    //   10 days ago: Dr 1110 Cash 100 / Cr 6110 Sales 100
    //   today:       Dr 7420 Rent  30 / Cr 1110 Cash   30
    private User postTwoEntries() throws Exception {
        String token = registerAndLogin();
        String me = mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getContentAsString();
        String accounts = mockMvc.perform(get("/api/accounts").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getContentAsString();
        User user = new User(((Number) JsonPath.read(me, "$.id")).longValue(), accounts);

        postEntry(token, TEN_DAYS_AGO, user.account("1110"), user.account("6110"), "100");
        postEntry(token, TODAY, user.account("7420"), user.account("1110"), "30");
        return user;
    }

    private void postEntry(String token, LocalDate date, long debitAccount, long creditAccount, String amount)
            throws Exception {
        String body = """
                {"entryDate": "%s", "description": "Test entry", "lines": [
                  {"accountId": %d, "debit": %s},
                  {"accountId": %d, "credit": %s}]}
                """.formatted(date, debitAccount, amount, creditAccount, amount);
        mockMvc.perform(post("/api/journal-entries")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }

    private String registerAndLogin() throws Exception {
        String body = """
                {"email": "user-%s@test.com", "password": "password123"}
                """.formatted(UUID.randomUUID());
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        String response = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }

    private static void assertTotals(DebitCredit actual, String debit, String credit) {
        assertThat(actual).isNotNull();
        assertThat(actual.debit()).isEqualByComparingTo(debit);
        assertThat(actual.credit()).isEqualByComparingTo(credit);
    }

    // A test user: their id and their accounts JSON, to look up account ids by code.
    private record User(long id, String accountsJson) {
        long account(String code) {
            List<Number> ids = JsonPath.read(accountsJson, "$[?(@.code == '" + code + "')].id");
            return ids.get(0).longValue();
        }
    }
}
