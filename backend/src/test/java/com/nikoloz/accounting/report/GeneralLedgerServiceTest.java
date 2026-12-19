package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.Account;
import com.nikoloz.accounting.account.AccountNotFoundException;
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
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

// Unit tests for ReportService.generalLedger, with BalanceQuery mocked.
@ExtendWith(MockitoExtension.class)
class GeneralLedgerServiceTest {

    private static final Long OWNER_ID = 1L;
    private static final Long CASH_ID = 3L;
    private static final LocalDate FROM = LocalDate.of(2026, 12, 1);
    private static final LocalDate TO = LocalDate.of(2026, 12, 31);

    @Mock
    private AccountRepository accountRepository;
    @Mock
    private BalanceQuery balanceQuery;

    @InjectMocks
    private ReportService reportService;

    @Test
    void openingRunningAndClosingBalances() {
        Account cash = new Account(new User("test@example.com", "hash"), "1110", "Cash", "ნაღდი", AccountType.ASSET, true);
        cash.setId(CASH_ID);
        when(accountRepository.findByIdAndOwnerId(CASH_ID, OWNER_ID)).thenReturn(Optional.of(cash));
        // Before December: Dr 500, Cr 200 -> opening balance 300.
        when(balanceQuery.rolledUpTotals(OWNER_ID, null, FROM.minusDays(1)))
                .thenReturn(Map.of(CASH_ID, new DebitCredit(new BigDecimal("500.00"), new BigDecimal("200.00"))));
        when(balanceQuery.ledgerLines(OWNER_ID, CASH_ID, FROM, TO)).thenReturn(List.of(
                line(10L, "2026-12-05", "100.00", "0.00"),
                line(11L, "2026-12-20", "0.00", "40.00")));

        GeneralLedgerResponse gl = reportService.generalLedger(OWNER_ID, CASH_ID, FROM, TO);

        assertThat(gl.openingBalance()).isEqualByComparingTo("300.00");
        assertThat(gl.lines()).extracting(GeneralLedgerLine::runningBalance)
                .usingComparatorForType(BigDecimal::compareTo, BigDecimal.class)
                .containsExactly(new BigDecimal("400.00"), new BigDecimal("360.00"));
        assertThat(gl.totalDebit()).isEqualByComparingTo("100.00");
        assertThat(gl.totalCredit()).isEqualByComparingTo("40.00");
        assertThat(gl.closingBalance()).isEqualByComparingTo("360.00");
    }

    @Test
    void noFromMeansOpeningIsZeroAndNoExtraQuery() {
        Account sales = new Account(new User("test@example.com", "hash"), "6110", "Sales", "გაყიდვები", AccountType.REVENUE, true);
        sales.setId(60L);
        when(accountRepository.findByIdAndOwnerId(60L, OWNER_ID)).thenReturn(Optional.of(sales));
        when(balanceQuery.ledgerLines(OWNER_ID, 60L, null, TO)).thenReturn(List.of(
                line(10L, "2026-12-05", "0.00", "100.00")));

        GeneralLedgerResponse gl = reportService.generalLedger(OWNER_ID, 60L, null, TO);

        assertThat(gl.openingBalance()).isEqualByComparingTo("0");
        assertThat(gl.closingBalance()).isEqualByComparingTo("100.00"); // revenue: credit - debit
        verify(balanceQuery, never()).rolledUpTotals(anyLong(), any(), any());
    }

    @Test
    void unknownAccountIsNotFound() {
        when(accountRepository.findByIdAndOwnerId(99L, OWNER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reportService.generalLedger(OWNER_ID, 99L, FROM, TO))
                .isInstanceOf(AccountNotFoundException.class);
    }

    @Test
    void fromAfterToIsRejectedBeforeAnyQuery() {
        assertThatThrownBy(() -> reportService.generalLedger(OWNER_ID, CASH_ID, TO, FROM))
                .isInstanceOf(InvalidReportPeriodException.class)
                .hasMessage("'from' (2026-12-31) must not be after 'to' (2026-12-01).");
        verifyNoInteractions(accountRepository, balanceQuery);
    }

    private static BalanceQuery.LedgerLine line(Long entryId, String date, String debit, String credit) {
        return new BalanceQuery.LedgerLine(entryId, LocalDate.parse(date), "Test", 1,
                CASH_ID, "1110", new BigDecimal(debit), new BigDecimal(credit));
    }
}
