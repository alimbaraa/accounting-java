package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.AccountType;

import java.math.BigDecimal;

// Total debits and total credits of one account over some period.
// Every report is built from these two numbers.
public record DebitCredit(BigDecimal debit, BigDecimal credit) {

    public static final DebitCredit ZERO = new DebitCredit(BigDecimal.ZERO, BigDecimal.ZERO);

    // The balance as an accountant reads it, so a "normal" balance is positive:
    // ASSET and EXPENSE grow with debits, LIABILITY, EQUITY and REVENUE grow with credits.
    // A contra account (for example 2230 Buildings Depreciation, type ASSET)
    // usually has more credits, so it comes out negative and reduces total assets.
    public BigDecimal balanceFor(AccountType type) {
        return switch (type) {
            case ASSET, EXPENSE -> debit.subtract(credit);
            case LIABILITY, EQUITY, REVENUE -> credit.subtract(debit);
        };
    }
}
