package com.nikoloz.accounting.account;

// Thrown when the id doesn't exist OR belongs to another user.
// Same message either way, so nobody can probe which ids exist (design rule 9).
public class AccountNotFoundException extends RuntimeException {

    public AccountNotFoundException(Long id) {
        super("Account not found: " + id);
    }
}
