package com.nikoloz.accounting.journal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

// What the client sends to post a new entry.
public record CreateJournalEntryRequest(
        @NotNull @PastOrPresent LocalDate entryDate,          // "2026-12-19"; future dates refused
        @NotBlank @Size(max = 500) String description,
        @NotNull @Size(min = 2, max = 100, message = "must have between 2 and 100 lines")
        List<@NotNull @Valid JournalLineRequest> lines        // @Valid: also check each line's own rules
) {
}
