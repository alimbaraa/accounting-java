package com.nikoloz.accounting.journal;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface JournalEntryRepository extends JpaRepository<JournalEntry, Long> {

    // Owner-scoped, like AccountRepository: another user's entry is simply "not found".
    // @EntityGraph: load the lines and their accounts in the SAME query (a JOIN),
    // instead of 1 query for the entry + 1 for lines + 1 per account ("N+1 problem").
    @EntityGraph(attributePaths = {"lines", "lines.account"})
    Optional<JournalEntry> findByIdAndOwnerId(Long id, Long ownerId);

    // NEW: all entries between two dates (inclusive), newest first, with lines and accounts.
    @EntityGraph(attributePaths = {"lines", "lines.account"})
    List<JournalEntry> findAllByOwnerIdAndEntryDateBetweenOrderByEntryDateDescIdDesc(
            Long ownerId, LocalDate from, LocalDate to);

    // NEW: has some entry already reversed this one? (reversal_of_id = id)
    boolean existsByReversalOfId(Long reversalOfId);
}
