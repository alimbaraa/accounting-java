package com.nikoloz.accounting.journal;

// The entry exists, but its current state doesn't allow the action:
// it was already reversed, or it is itself a reversal. -> 409 Conflict
public class JournalEntryConflictException extends RuntimeException {

    public JournalEntryConflictException(String message) {
        super(message);
    }
}
