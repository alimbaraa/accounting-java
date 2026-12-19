package com.nikoloz.accounting.journal;

import com.nikoloz.accounting.account.Account;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Entity
@Table(name = "journal_lines")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class JournalLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "entry_id", nullable = false, updatable = false)
    private JournalEntry entry;

    @Column(name = "line_no", nullable = false, updatable = false)
    private int lineNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false, updatable = false)
    private Account account;

    @Column(nullable = false, precision = 15, scale = 2, updatable = false)
    private BigDecimal debit;

    @Column(nullable = false, precision = 15, scale = 2, updatable = false)
    private BigDecimal credit;

    // Package-private: only JournalEntry.addLine creates lines.
    JournalLine(JournalEntry entry, int lineNo, Account account, BigDecimal debit, BigDecimal credit) {
        this.entry = entry;
        this.lineNo = lineNo;
        this.account = account;
        this.debit = debit;
        this.credit = credit;
    }
}
