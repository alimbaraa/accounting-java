package com.nikoloz.accounting.journal;

import com.nikoloz.accounting.account.Account;
import com.nikoloz.accounting.auth.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Entity
@Table(name = "journal_entries")
@Getter                                             // no @Setter: a posted entry never changes
@NoArgsConstructor(access = AccessLevel.PROTECTED)  // JPA needs it, our code doesn't
public class JournalEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false, updatable = false)
    private User owner;

    @Column(name = "entry_date", nullable = false, updatable = false)
    private LocalDate entryDate;

    @Column(nullable = false, length = 500, updatable = false)
    private String description;

    // The entry this one cancels; null for a normal entry.
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reversal_of_id", updatable = false)
    private JournalEntry reversalOf;

    // Saving the entry also saves its lines (cascade), in line order.
    @OneToMany(mappedBy = "entry", cascade = CascadeType.PERSIST)
    @OrderBy("lineNo")
    private List<JournalLine> lines = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Version
    private Long version;

    public JournalEntry(User owner, LocalDate entryDate, String description, JournalEntry reversalOf) {
        this.owner = owner;
        this.entryDate = entryDate;
        this.description = description;
        this.reversalOf = reversalOf;
    }

    // The only way to add a line: it numbers the line and links it back to this entry.
    public void addLine(Account account, BigDecimal debit, BigDecimal credit) {
        lines.add(new JournalLine(this, lines.size() + 1, account, debit, credit));
    }

    // Read-only view, so nobody can add or remove lines behind addLine's back.
    public List<JournalLine> getLines() {
        return Collections.unmodifiableList(lines);
    }

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }
}
