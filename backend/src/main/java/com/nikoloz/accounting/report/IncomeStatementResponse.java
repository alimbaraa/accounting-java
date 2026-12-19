package com.nikoloz.accounting.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// Profit and loss for a period. Sections: 6000, 7000, 8000, 9000.
// totalIncome = all REVENUE accounts, totalExpenses = all EXPENSE accounts,
// netProfit = totalIncome - totalExpenses (negative = a loss).
public record IncomeStatementResponse(
        LocalDate from,     // null = from the first entry
        LocalDate to,
        List<ReportSection> sections,
        BigDecimal totalIncome,
        BigDecimal totalExpenses,
        BigDecimal netProfit
) {
}
