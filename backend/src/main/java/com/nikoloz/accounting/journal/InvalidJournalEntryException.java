package com.nikoloz.accounting.journal;

// The request is well-formed JSON but breaks an accounting rule:
// debits != credits, a line with both or neither side, or posting to a parent account.
public class InvalidJournalEntryException extends RuntimeException {

    public InvalidJournalEntryException(String message) {
        super(message);
    }
}
