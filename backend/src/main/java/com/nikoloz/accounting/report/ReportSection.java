package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.AccountType;

import java.math.BigDecimal;
import java.util.List;

// One top-level account (for example 6000 Operating Revenue) with every account below it.
// total = the top-level account's own rolled-up amount.
public record ReportSection(
        Long accountId,
        String code,
        String nameEn,
        String nameKa,
        AccountType type,
        BigDecimal total,
        List<ReportLine> lines
) {
}
