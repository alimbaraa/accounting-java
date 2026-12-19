package com.nikoloz.accounting.report;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static com.nikoloz.accounting.account.AccountType.*;
import static org.assertj.core.api.Assertions.assertThat;

// Plain unit test: no Spring, no database, runs in milliseconds.
class DebitCreditTest {

    private final DebitCredit totals = new DebitCredit(new BigDecimal("100.00"), new BigDecimal("30.00"));

    @Test
    void debitNormalTypesAreDebitMinusCredit() {
        assertThat(totals.balanceFor(ASSET)).isEqualByComparingTo("70.00");
        assertThat(totals.balanceFor(EXPENSE)).isEqualByComparingTo("70.00");
    }

    @Test
    void creditNormalTypesAreCreditMinusDebit() {
        assertThat(totals.balanceFor(LIABILITY)).isEqualByComparingTo("-70.00");
        assertThat(totals.balanceFor(EQUITY)).isEqualByComparingTo("-70.00");
        assertThat(totals.balanceFor(REVENUE)).isEqualByComparingTo("-70.00");
    }

    @Test
    void contraAssetWithMoreCreditsIsNegative() {
        DebitCredit depreciation = new DebitCredit(BigDecimal.ZERO, new BigDecimal("500.00"));
        assertThat(depreciation.balanceFor(ASSET)).isEqualByComparingTo("-500.00");
    }
}
