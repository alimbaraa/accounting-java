package com.nikoloz.accounting.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// The whole trial balance. totalDebit and totalCredit add up LEAF rows only:
// adding parents too would count every amount two or three times.
// In double entry they must always be equal; "balanced" says whether they are.
public record TrialBalanceResponse(
        LocalDate asOf,
        List<TrialBalanceRow> rows,
        BigDecimal totalDebit,
        BigDecimal totalCredit,
        boolean balanced
) {
}
