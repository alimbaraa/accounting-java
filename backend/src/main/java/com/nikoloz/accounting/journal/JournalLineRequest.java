package com.nikoloz.accounting.journal;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

// One line of a new entry. Send either debit or credit; the other may be left out (= 0).
// "Exactly one side" and "debits = credits" involve several fields, so JournalService checks them.
public record JournalLineRequest(
        @NotNull Long accountId,
        @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal debit,   // fits NUMERIC(15, 2)
        @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal credit
) {
}
