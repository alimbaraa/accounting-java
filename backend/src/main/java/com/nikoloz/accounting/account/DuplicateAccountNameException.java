package com.nikoloz.accounting.account;

// A sibling (same parent) already has this name, ignoring upper/lower case.
public class DuplicateAccountNameException extends RuntimeException {

    public DuplicateAccountNameException(String name) {
        super("An account with this name already exists under the same parent: " + name);
    }
}
