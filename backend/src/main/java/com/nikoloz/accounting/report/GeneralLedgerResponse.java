package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.AccountType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// The general ledger of one account: opening balance, every line in the period,
// closing balance. Check: opening + (movement in the period) = closing.
public record GeneralLedgerResponse(
        Long accountId,
        String code,
        String nameEn,
        String nameKa,
        AccountType type,
        LocalDate from,               // null = from the first entry, so opening is 0
        LocalDate to,
        BigDecimal openingBalance,
        List<GeneralLedgerLine> lines,
        BigDecimal totalDebit,
        BigDecimal totalCredit,
        BigDecimal closingBalance
) {
}
