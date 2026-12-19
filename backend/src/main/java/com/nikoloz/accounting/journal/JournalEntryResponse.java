package com.nikoloz.accounting.journal;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

// One entry with its lines, as the API returns it.
public record JournalEntryResponse(
        Long id,
        LocalDate entryDate,
        String description,
        Long reversalOfId,     // null for a normal entry
        Instant createdAt,
        BigDecimal total,      // sum of debits (= sum of credits), handy for lists
        List<JournalLineResponse> lines
) {

    public static JournalEntryResponse from(JournalEntry entry) {
        // Same trick as AccountResponse: a LAZY proxy's id needs no extra query.
        Long reversalOfId = entry.getReversalOf() == null ? null : entry.getReversalOf().getId();

        BigDecimal total = entry.getLines().stream()
                .map(JournalLine::getDebit)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new JournalEntryResponse(
                entry.getId(),
                entry.getEntryDate(),
                entry.getDescription(),
                reversalOfId,
                entry.getCreatedAt(),
                total,
                entry.getLines().stream().map(JournalLineResponse::from).toList()
        );
    }
}
