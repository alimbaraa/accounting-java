package com.nikoloz.accounting.journal;

import com.nikoloz.accounting.account.Account;

import java.math.BigDecimal;

// One line as the API returns it. Includes the account's code and names so a
// client can show "1110 Cash" without a second request.
public record JournalLineResponse(
        int lineNo,
        Long accountId,
        String accountCode,
        String accountNameEn,
        String accountNameKa,
        BigDecimal debit,
        BigDecimal credit
) {

    public static JournalLineResponse from(JournalLine line) {
        Account account = line.getAccount();   // must be called inside a transaction (LAZY)
        return new JournalLineResponse(
                line.getLineNo(),
                account.getId(),
                account.getCode(),
                account.getNameEn(),
                account.getNameKa(),
                line.getDebit(),
                line.getCredit()
        );
    }
}
