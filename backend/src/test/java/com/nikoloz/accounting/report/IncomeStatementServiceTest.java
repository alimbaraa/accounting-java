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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.nikoloz.accounting.account.AccountType.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

// Unit tests for ReportService.incomeStatement, with BalanceQuery mocked.
@ExtendWith(MockitoExtension.class)
class IncomeStatementServiceTest {

    private static final Long OWNER_ID = 1L;
    private static final LocalDate FROM = LocalDate.of(2026, 1, 1);
    private static final LocalDate TO = LocalDate.of(2026, 12, 31);

    @Mock
    private AccountRepository accountRepository;
    @Mock
    private BalanceQuery balanceQuery;

    @InjectMocks
    private ReportService reportService;

    private final User owner = new User("test@example.com", "hash");
    private final Map<Long, DebitCredit> totals = new HashMap<>();

    @Test
    void mixedFolderIsNettedAndProfitComesFromLeaves() {
        // Cash is here to prove that ASSET sections are left out of the income statement.
        Account assets = account(1L, "1000", ASSET, null);
        Account cash = account(2L, "1110", ASSET, assets);
        Account revenue = account(60L, "6000", REVENUE, null);
        Account sales = account(61L, "6110", REVENUE, revenue);
        Account expenses = account(70L, "7000", EXPENSE, null);
        Account rent = account(71L, "7420", EXPENSE, expenses);
        // 8000 is typed REVENUE but holds both income (8100) and expenses (8200).
        Account nonOperating = account(80L, "8000", REVENUE, null);
        Account nonOpIncome = account(81L, "8100", REVENUE, nonOperating);
        Account interestIncome = account(82L, "8110", REVENUE, nonOpIncome);
        Account nonOpExpenses = account(83L, "8200", EXPENSE, nonOperating);
        Account interestExpense = account(84L, "8210", EXPENSE, nonOpExpenses);
        when(accountRepository.findAllByOwnerIdOrderByCode(OWNER_ID)).thenReturn(List.of(
                assets, cash, revenue, sales, expenses, rent,
                nonOperating, nonOpIncome, interestIncome, nonOpExpenses, interestExpense));

        // Rolled-up totals, as BalanceQuery would return them.
        credit("100.00", sales, revenue);
        debit("30.00", rent, expenses);
        credit("20.00", interestIncome, nonOpIncome);
        debit("5.00", interestExpense, nonOpExpenses);
        totals.put(nonOperating.getId(), new DebitCredit(new BigDecimal("5.00"), new BigDecimal("20.00")));
        debit("85.00", cash, assets);
        when(balanceQuery.rolledUpTotals(OWNER_ID, FROM, TO)).thenReturn(totals);

        IncomeStatementResponse is = reportService.incomeStatement(OWNER_ID, FROM, TO, false);

        assertThat(is.sections()).extracting(ReportSection::code).containsExactly("6000", "7000", "8000");
        assertThat(is.sections().get(0).total()).isEqualByComparingTo("100.00");
        assertThat(is.sections().get(1).total()).isEqualByComparingTo("30.00");
        assertThat(is.sections().get(2).total()).isEqualByComparingTo("15.00");   // 20 income - 5 expense
        assertThat(is.sections().get(2).lines()).extracting(ReportLine::code)
                .containsExactly("8100", "8110", "8200", "8210");
        assertThat(is.totalIncome()).isEqualByComparingTo("120.00");
        assertThat(is.totalExpenses()).isEqualByComparingTo("35.00");
        assertThat(is.netProfit()).isEqualByComparingTo("85.00");
    }

    @Test
    void fromAfterToIsRejectedBeforeAnyQuery() {
        assertThatThrownBy(() -> reportService.incomeStatement(OWNER_ID, TO, FROM, false))
                .isInstanceOf(InvalidReportPeriodException.class);
        verifyNoInteractions(accountRepository, balanceQuery);
    }

    private void debit(String amount, Account... accounts) {
        for (Account a : accounts) {
            totals.put(a.getId(), new DebitCredit(new BigDecimal(amount), BigDecimal.ZERO));
        }
    }

    private void credit(String amount, Account... accounts) {
        for (Account a : accounts) {
            totals.put(a.getId(), new DebitCredit(BigDecimal.ZERO, new BigDecimal(amount)));
        }
    }

    private Account account(Long id, String code, AccountType type, Account parent) {
        Account a = new Account(owner, code, "Name " + code, "სახელი " + code, type, true);
        a.setId(id);
        a.setParent(parent);
        return a;
    }
}
