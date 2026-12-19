package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.Account;
import com.nikoloz.accounting.account.AccountRepository;
import com.nikoloz.accounting.account.AccountType;
import com.nikoloz.accounting.auth.User;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static com.nikoloz.accounting.account.AccountType.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

// Unit tests for ReportService.balanceSheet, with BalanceQuery mocked.
@ExtendWith(MockitoExtension.class)
class BalanceSheetServiceTest {

    private static final Long OWNER_ID = 1L;

    @Mock
    private AccountRepository accountRepository;
    @Mock
    private BalanceQuery balanceQuery;

    @InjectMocks
    private ReportService reportService;

    private final User owner = new User("test@example.com", "hash");

    @Test
    void profitNotYetClosedMakesItBalance() {
        Account assets = account(1L, "1000", ASSET);
        Account liabilities = account(3L, "3000", LIABILITY);
        Account equity = account(5L, "5000", EQUITY);
        Account revenue = account(6L, "6000", REVENUE);
        Account expenses = account(7L, "7000", EXPENSE);
        when(accountRepository.findAllByOwnerIdOrderByCode(OWNER_ID))
                .thenReturn(List.of(assets, liabilities, equity, revenue, expenses));

        // Owner put in 500, borrowed 200, earned 300 and spent 100 -> cash 900.
        LocalDate today = LocalDate.now();
        when(balanceQuery.rolledUpTotals(OWNER_ID, null, today)).thenReturn(Map.of(
                1L, dc("1300.00", "400.00"),
                3L, dc("0.00", "200.00"),
                5L, dc("0.00", "500.00"),
                6L, dc("0.00", "300.00"),
                7L, dc("100.00", "0.00")));

        BalanceSheetResponse bs = reportService.balanceSheet(OWNER_ID, null, false);

        assertThat(bs.asOf()).isEqualTo(today);
        assertThat(bs.assets()).extracting(ReportSection::code).containsExactly("1000");
        assertThat(bs.totalAssets()).isEqualByComparingTo("900.00");
        assertThat(bs.totalLiabilities()).isEqualByComparingTo("200.00");
        assertThat(bs.profitNotYetClosed()).isEqualByComparingTo("200.00");
        assertThat(bs.totalEquity()).isEqualByComparingTo("700.00");
        assertThat(bs.totalLiabilitiesAndEquity()).isEqualByComparingTo("900.00");
        assertThat(bs.balanced()).isTrue();
    }

    @Test
    void unbalancedDataIsReportedNotHidden() {
        // Can't happen with real entries (every entry balances), but if it ever did,
        // the report must say so instead of pretending.
        Account assets = account(1L, "1000", ASSET);
        when(accountRepository.findAllByOwnerIdOrderByCode(OWNER_ID)).thenReturn(List.of(assets));
        LocalDate asOf = LocalDate.of(2026, 12, 31);
        when(balanceQuery.rolledUpTotals(OWNER_ID, null, asOf)).thenReturn(Map.of(1L, dc("10.00", "0.00")));

        BalanceSheetResponse bs = reportService.balanceSheet(OWNER_ID, asOf, false);

        assertThat(bs.balanced()).isFalse();
    }

    private static DebitCredit dc(String debit, String credit) {
        return new DebitCredit(new BigDecimal(debit), new BigDecimal(credit));
    }

    private Account account(Long id, String code, AccountType type) {
        Account a = new Account(owner, code, "Name " + code, "სახელი " + code, type, true);
        a.setId(id);
        return a;
    }
}
