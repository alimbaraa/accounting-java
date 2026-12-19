package com.nikoloz.accounting.journal;

import org.springframework.data.jpa.repository.JpaRepository;

public interface JournalLineRepository extends JpaRepository<JournalLine, Long> {

    // Has anything ever been posted to this account? Used by AccountService (step 3.8).
    boolean existsByAccountId(Long accountId);
}
