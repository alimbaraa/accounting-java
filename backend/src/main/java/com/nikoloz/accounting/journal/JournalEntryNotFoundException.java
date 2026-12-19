package com.nikoloz.accounting.journal;

// The id doesn't exist OR belongs to another user. Same message either way (design rule 9).
public class JournalEntryNotFoundException extends RuntimeException {

    public JournalEntryNotFoundException(Long id) {
        super("Journal entry not found: " + id);
    }
}
