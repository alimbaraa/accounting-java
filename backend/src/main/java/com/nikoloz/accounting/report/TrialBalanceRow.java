package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.AccountType;

import java.math.BigDecimal;

// One account in the trial balance. Parents carry the rolled-up totals of their sub-accounts.
public record TrialBalanceRow(
        Long accountId,
        String code,
        String nameEn,
        String nameKa,
        AccountType type,
        Long parentId,      // the frontend builds the collapsible tree from this, like /api/accounts
        boolean leaf,       // true = no sub-accounts, so these totals are this account's own lines
        BigDecimal debit,
        BigDecimal credit,
        BigDecimal balance  // signed by type, see DebitCredit.balanceFor
) {
}
