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
import java.util.UUID;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// The report endpoints over HTTP: real security, real Postgres.
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@ActiveProfiles("test")
class ReportApiIntegrationTest {

    private static final LocalDate TODAY = LocalDate.now();

    @Autowired
    private MockMvc mockMvc;

    @Test
    void trialBalanceWithoutTokenIs401() throws Exception {
        mockMvc.perform(get("/api/reports/trial-balance"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void trialBalanceIsBalancedAndRolledUp() throws Exception {
        String token = registerAndLogin();
        String accounts = accounts(token);
        // 10 days ago: Dr Cash 100 / Cr Sales 100. Today: Dr Rent 30 / Cr Cash 30.
        postEntry(token, TODAY.minusDays(10), id(accounts, "1110"), id(accounts, "6110"), "100");
        postEntry(token, TODAY, id(accounts, "7420"), id(accounts, "1110"), "30");

        mockMvc.perform(get("/api/reports/trial-balance").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.asOf").value(TODAY.toString()))
                .andExpect(jsonPath("$.totalDebit").value(130.00))
                .andExpect(jsonPath("$.totalCredit").value(130.00))
                .andExpect(jsonPath("$.balanced").value(true))
                // 3 leaves (1110, 6110, 7420) + their parents (1100, 1000, 6100, 6000, 7400, 7000)
                .andExpect(jsonPath("$.rows", hasSize(9)))
                .andExpect(jsonPath("$.rows[?(@.code == '1000')].balance").value(70.00))
                .andExpect(jsonPath("$.rows[?(@.code == '1000')].leaf").value(false))
                .andExpect(jsonPath("$.rows[?(@.code == '6000')].balance").value(100.00))
                .andExpect(jsonPath("$.rows[?(@.code == '7420')].balance").value(30.00));
    }

    @Test
    void asOfLeavesOutLaterEntries() throws Exception {
        String token = registerAndLogin();
        String accounts = accounts(token);
        postEntry(token, TODAY.minusDays(10), id(accounts, "1110"), id(accounts, "6110"), "100");
        postEntry(token, TODAY, id(accounts, "7420"), id(accounts, "1110"), "30");

        mockMvc.perform(get("/api/reports/trial-balance")
                        .param("asOf", TODAY.minusDays(1).toString())
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDebit").value(100.00))
                .andExpect(jsonPath("$.rows[?(@.code == '1110')].balance").value(100.00))
                .andExpect(jsonPath("$.rows[?(@.code == '7420')]").isEmpty());
    }

    @Test
    void includeZeroShowsAllAccounts() throws Exception {
        String token = registerAndLogin();

        mockMvc.perform(get("/api/reports/trial-balance")
                        .param("includeZero", "true")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rows", hasSize(206)))
                .andExpect(jsonPath("$.totalDebit").value(0))
                .andExpect(jsonPath("$.balanced").value(true));
    }

    @Test
    void badDateIs400() throws Exception {
        String token = registerAndLogin();

        mockMvc.perform(get("/api/reports/trial-balance")
                        .param("asOf", "19-12-2026")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());
    }

    // ---------- general ledger (4.3) ----------

    @Test
    void ledgerShowsOpeningRunningAndClosingBalance() throws Exception {
        String token = registerAndLogin();
        String accounts = accounts(token);
        long cash = id(accounts, "1110");
        postEntry(token, TODAY.minusDays(10), cash, id(accounts, "6110"), "100");
        postEntry(token, TODAY.minusDays(3), id(accounts, "7420"), cash, "30");
        postEntry(token, TODAY, cash, id(accounts, "6110"), "50");

        mockMvc.perform(get("/api/reports/general-ledger")
                        .param("accountId", String.valueOf(cash))
                        .param("from", TODAY.minusDays(5).toString())
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("1110"))
                .andExpect(jsonPath("$.openingBalance").value(100.00))
                .andExpect(jsonPath("$.lines", hasSize(2)))
                .andExpect(jsonPath("$.lines[0].credit").value(30.00))
                .andExpect(jsonPath("$.lines[0].runningBalance").value(70.00))
                .andExpect(jsonPath("$.lines[1].debit").value(50.00))
                .andExpect(jsonPath("$.lines[1].runningBalance").value(120.00))
                .andExpect(jsonPath("$.closingBalance").value(120.00));
    }

    @Test
    void parentLedgerIncludesSubAccountLines() throws Exception {
        String token = registerAndLogin();
        String accounts = accounts(token);
        postEntry(token, TODAY, id(accounts, "1110"), id(accounts, "6110"), "100");

        mockMvc.perform(get("/api/reports/general-ledger")
                        .param("accountId", String.valueOf(id(accounts, "1000")))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lines", hasSize(1)))
                .andExpect(jsonPath("$.lines[0].accountCode").value("1110"))
                .andExpect(jsonPath("$.closingBalance").value(100.00));
    }

    @Test
    void ledgerOfAnotherUsersAccountIs404() throws Exception {
        String otherAccounts = accounts(registerAndLogin());
        String token = registerAndLogin();

        mockMvc.perform(get("/api/reports/general-ledger")
                        .param("accountId", String.valueOf(id(otherAccounts, "1110")))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }

    @Test
    void ledgerFromAfterToIs400() throws Exception {
        String token = registerAndLogin();
        long cash = id(accounts(token), "1110");

        mockMvc.perform(get("/api/reports/general-ledger")
                        .param("accountId", String.valueOf(cash))
                        .param("from", "2026-12-31")
                        .param("to", "2026-12-01")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("'from' (2026-12-31) must not be after 'to' (2026-12-01)."));
    }

    // ---------- income statement (4.4) ----------

    @Test
    void incomeStatementWithoutTokenIs401() throws Exception {
        mockMvc.perform(get("/api/reports/income-statement"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void incomeStatementShowsSectionsAndNetProfit() throws Exception {
        String token = registerAndLogin();
        String accounts = accounts(token);
        long cash = id(accounts, "1110");
        postEntry(token, TODAY.minusDays(40), cash, id(accounts, "6110"), "999"); // before the period
        postEntry(token, TODAY.minusDays(10), cash, id(accounts, "6110"), "100");
        postEntry(token, TODAY.minusDays(5), id(accounts, "7420"), cash, "30");
        postEntry(token, TODAY, cash, id(accounts, "8110"), "20");               // interest income
        postEntry(token, TODAY, id(accounts, "8210"), cash, "5");                // interest expense

        mockMvc.perform(get("/api/reports/income-statement")
                        .param("from", TODAY.minusDays(30).toString())
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.to").value(TODAY.toString()))
                .andExpect(jsonPath("$.sections[*].code").value(contains("6000", "7000", "8000", "9000"))) // empty sections still show
                .andExpect(jsonPath("$.sections[3].lines", hasSize(0)))
                .andExpect(jsonPath("$.sections[0].total").value(100.00))
                .andExpect(jsonPath("$.sections[2].total").value(15.00))
                .andExpect(jsonPath("$.totalIncome").value(120.00))
                .andExpect(jsonPath("$.totalExpenses").value(35.00))
                .andExpect(jsonPath("$.netProfit").value(85.00));
    }

    @Test
    void incomeStatementWithNoEntriesIsZero() throws Exception {
        String token = registerAndLogin();

        mockMvc.perform(get("/api/reports/income-statement").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections", hasSize(4)))   // 6000, 7000, 8000, 9000, all empty
                .andExpect(jsonPath("$.sections[0].lines", hasSize(0)))
                .andExpect(jsonPath("$.netProfit").value(0));
    }

    // ---------- balance sheet (4.5) ----------

    @Test
    void balanceSheetWithoutTokenIs401() throws Exception {
        mockMvc.perform(get("/api/reports/balance-sheet"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void balanceSheetBalancesWithProfitNotYetClosed() throws Exception {
        String token = registerAndLogin();
        String a = accounts(token);
        long cash = id(a, "1110");
        postEntry(token, TODAY.minusDays(20), cash, id(a, "5110"), "1000");            // owner invests
        postEntry(token, TODAY.minusDays(15), id(a, "2160"), id(a, "3110"), "600");    // equipment on credit
        postEntry(token, TODAY.minusDays(10), cash, id(a, "6110"), "400");             // sales
        postEntry(token, TODAY.minusDays(5), id(a, "7455"), id(a, "2260"), "50");      // depreciation (contra asset)
        postEntry(token, TODAY, id(a, "7420"), cash, "100");                           // rent

        // Assets: cash 1300 + equipment 600 - depreciation 50 = 1850
        // Liabilities: 600. Equity: shares 1000 + profit (400 - 50 - 100 = 250) = 1250
        mockMvc.perform(get("/api/reports/balance-sheet").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assets[*].code").value(contains("1000", "2000")))
                .andExpect(jsonPath("$.assets[1].total").value(550.00))
                .andExpect(jsonPath("$.assets[1].lines[?(@.code == '2260')].amount").value(-50.00))
                .andExpect(jsonPath("$.liabilities[*].code").value(contains("3000", "4000")))
                .andExpect(jsonPath("$.equity[*].code").value(contains("5000")))
                .andExpect(jsonPath("$.totalAssets").value(1850.00))
                .andExpect(jsonPath("$.totalLiabilities").value(600.00))
                .andExpect(jsonPath("$.profitNotYetClosed").value(250.00))
                .andExpect(jsonPath("$.totalEquity").value(1250.00))
                .andExpect(jsonPath("$.totalLiabilitiesAndEquity").value(1850.00))
                .andExpect(jsonPath("$.balanced").value(true));

        // A day earlier the rent wasn't paid yet: cash 1400, profit 350.
        mockMvc.perform(get("/api/reports/balance-sheet")
                        .param("asOf", TODAY.minusDays(1).toString())
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAssets").value(1950.00))
                .andExpect(jsonPath("$.profitNotYetClosed").value(350.00))
                .andExpect(jsonPath("$.balanced").value(true));
    }

    @Test
    void newUsersBalanceSheetIsZeroAndBalanced() throws Exception {
        String token = registerAndLogin();

        mockMvc.perform(get("/api/reports/balance-sheet").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAssets").value(0))
                .andExpect(jsonPath("$.totalLiabilitiesAndEquity").value(0))
                .andExpect(jsonPath("$.balanced").value(true));
    }

    // ---------- helpers ----------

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

    private String accounts(String token) throws Exception {
        return mockMvc.perform(get("/api/accounts").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getContentAsString();
    }

    private static long id(String accountsJson, String code) {
        List<Number> ids = JsonPath.read(accountsJson, "$[?(@.code == '" + code + "')].id");
        return ids.get(0).longValue();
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
}
