package com.nikoloz.accounting.report;

// Thrown when a report's "from" date is after its "to" date. Mapped to 400.
public class InvalidReportPeriodException extends RuntimeException {

    public InvalidReportPeriodException(String message) {
        super(message);
    }
}
