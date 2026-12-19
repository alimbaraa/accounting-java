package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.Account;
import com.nikoloz.accounting.account.AccountRepository;
import com.nikoloz.accounting.account.AccountType;
import com.nikoloz.accounting.auth.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Unit test: BalanceQuery is mocked, so we decide the totals and check what the service builds.
@ExtendWith(MockitoExtension.class)
class ReportServiceTest {

    private static final Long OWNER_ID = 1L;
    private static final LocalDate AS_OF = LocalDate.of(2026, 12, 19);

    @Mock
    private AccountRepository accountRepository;
    @Mock
    private BalanceQuery balanceQuery;

    @InjectMocks
    private ReportService reportService;

    private final User owner = new User("test@example.com", "hash");
    private Account assets;      // 1000, parent of 1100
    private Account cashGroup;   // 1100, parent of 1110
    private Account cash;        // 1110, leaf
    private Account sales;       // 6110, leaf
    private Account longTerm;    // 2000, no lines

    @BeforeEach
    void setUp() {
        assets = account(1L, "1000", AccountType.ASSET, null);
        cashGroup = account(2L, "1100", AccountType.ASSET, assets);
        cash = account(3L, "1110", AccountType.ASSET, cashGroup);
        sales = account(4L, "6110", AccountType.REVENUE, null);
        longTerm = account(5L, "2000", AccountType.ASSET, null);
        when(accountRepository.findAllByOwnerIdOrderByCode(OWNER_ID))
                .thenReturn(List.of(assets, cashGroup, cash, longTerm, sales));

        // What BalanceQuery would return after "Dr Cash 100 / Cr Sales 100": rolled up to 1100 and 1000.
        DebitCredit cashTotals = new DebitCredit(new BigDecimal("100.00"), BigDecimal.ZERO);
        when(balanceQuery.rolledUpTotals(OWNER_ID, null, AS_OF)).thenReturn(Map.of(
                1L, cashTotals, 2L, cashTotals, 3L, cashTotals,
                4L, new DebitCredit(BigDecimal.ZERO, new BigDecimal("100.00"))));
    }

    @Test
    void totalsCountLeafAccountsOnly() {
        TrialBalanceResponse tb = reportService.trialBalance(OWNER_ID, AS_OF, false);

        // 100, not 300: 1000 and 1100 are parents and repeat 1110's amount.
        assertThat(tb.totalDebit()).isEqualByComparingTo("100.00");
        assertThat(tb.totalCredit()).isEqualByComparingTo("100.00");
        assertThat(tb.balanced()).isTrue();
    }

    @Test
    void rowsAreSignedAndMarkedLeafOrParent() {
        TrialBalanceResponse tb = reportService.trialBalance(OWNER_ID, AS_OF, false);

        TrialBalanceRow assetsRow = tb.rows().get(0);
        assertThat(assetsRow.code()).isEqualTo("1000");
        assertThat(assetsRow.leaf()).isFalse();
        assertThat(assetsRow.balance()).isEqualByComparingTo("100.00");

        TrialBalanceRow salesRow = tb.rows().get(3);
        assertThat(salesRow.code()).isEqualTo("6110");
        assertThat(salesRow.leaf()).isTrue();
        assertThat(salesRow.parentId()).isNull();
        assertThat(salesRow.balance()).isEqualByComparingTo("100.00"); // revenue: credit - debit
    }

    @Test
    void accountsWithoutLinesAreHiddenUnlessIncludeZero() {
        assertThat(reportService.trialBalance(OWNER_ID, AS_OF, false).rows())
                .extracting(TrialBalanceRow::code)
                .containsExactly("1000", "1100", "1110", "6110");

        TrialBalanceRow longTermRow = reportService.trialBalance(OWNER_ID, AS_OF, true).rows().get(3);
        assertThat(longTermRow.code()).isEqualTo("2000");
        assertThat(longTermRow.debit()).isEqualByComparingTo("0");
        assertThat(longTermRow.balance()).isEqualByComparingTo("0");
    }

    @Test
    void missingAsOfMeansToday() {
        LocalDate today = LocalDate.now();
        when(balanceQuery.rolledUpTotals(OWNER_ID, null, today)).thenReturn(Map.of());

        TrialBalanceResponse tb = reportService.trialBalance(OWNER_ID, null, false);

        assertThat(tb.asOf()).isEqualTo(today);
        verify(balanceQuery).rolledUpTotals(OWNER_ID, null, today);
    }

    private Account account(Long id, String code, AccountType type, Account parent) {
        Account a = new Account(owner, code, "Name " + code, "სახელი " + code, type, true);
        a.setId(id);
        a.setParent(parent);
        return a;
    }
}
