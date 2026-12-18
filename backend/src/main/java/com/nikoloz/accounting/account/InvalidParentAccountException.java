package com.nikoloz.accounting.account;

// The parent exists, but you can't add a sub-account under it
// (a top-level x000 header, one of 8000/9000/9100, or it already has 9999 children).
public class InvalidParentAccountException extends RuntimeException {

    public InvalidParentAccountException(String message) {
        super(message);
    }
}
