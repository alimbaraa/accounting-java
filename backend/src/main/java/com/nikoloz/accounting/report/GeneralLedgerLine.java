package com.nikoloz.accounting.report;

import java.math.BigDecimal;
import java.time.LocalDate;

// One line in the general ledger, with the balance right after it.
public record GeneralLedgerLine(
        Long entryId,
        LocalDate entryDate,
        String description,
        int lineNo,
        Long accountId,       // where the line was posted (a sub-account, for a parent's ledger)
        String accountCode,
        BigDecimal debit,
        BigDecimal credit,
        BigDecimal runningBalance
) {
}
