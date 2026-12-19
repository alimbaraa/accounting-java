package com.nikoloz.accounting.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// What the business owns (assets) and who has a claim on it (liabilities, equity) on one date.
// The accounting equation: totalAssets = totalLiabilities + totalEquity. "balanced" checks it.
public record BalanceSheetResponse(
        LocalDate asOf,
        List<ReportSection> assets,        // 1000 Current, 2000 Non-current
        List<ReportSection> liabilities,   // 3000 Current, 4000 Non-current
        List<ReportSection> equity,        // 5000
        BigDecimal totalAssets,
        BigDecimal totalLiabilities,
        // All income minus all expenses up to asOf. It belongs to the owners (equity),
        // but there are no year-end closing entries yet to move it into 5300, so we add it here.
        BigDecimal profitNotYetClosed,
        BigDecimal totalEquity,            // equity sections + profitNotYetClosed
        BigDecimal totalLiabilitiesAndEquity,
        boolean balanced
) {
}
