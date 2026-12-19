package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.AccountType;

import java.math.BigDecimal;

// One account inside a section of the income statement or balance sheet.
public record ReportLine(
        Long accountId,
        String code,
        String nameEn,
        String nameKa,
        AccountType type,
        Long parentId,
        boolean leaf,
        BigDecimal amount   // signed by the account's own type (DebitCredit.balanceFor)
) {
}
