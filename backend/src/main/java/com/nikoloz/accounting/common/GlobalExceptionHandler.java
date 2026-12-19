package com.nikoloz.accounting.common;

import com.nikoloz.accounting.account.AccountNotFoundException;
import com.nikoloz.accounting.account.DuplicateAccountNameException;
import com.nikoloz.accounting.account.InvalidParentAccountException;
import com.nikoloz.accounting.auth.EmailAlreadyExistsException;
import com.nikoloz.accounting.auth.InvalidCredentialsException;
import com.nikoloz.accounting.journal.InvalidJournalEntryException;
import com.nikoloz.accounting.journal.JournalEntryConflictException;
import com.nikoloz.accounting.journal.JournalEntryNotFoundException;
import com.nikoloz.accounting.report.InvalidReportPeriodException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(EmailAlreadyExistsException.class)
    public ProblemDetail handleEmailAlreadyExists(EmailAlreadyExistsException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ProblemDetail handleInvalidCredentials(InvalidCredentialsException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ex.getMessage());
    }

    @ExceptionHandler(AccountNotFoundException.class)
    public ProblemDetail handleAccountNotFound(AccountNotFoundException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(InvalidParentAccountException.class)
    public ProblemDetail handleInvalidParent(InvalidParentAccountException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(DuplicateAccountNameException.class)
    public ProblemDetail handleDuplicateName(DuplicateAccountNameException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(JournalEntryNotFoundException.class)
    public ProblemDetail handleJournalEntryNotFound(JournalEntryNotFoundException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(InvalidJournalEntryException.class)
    public ProblemDetail handleInvalidJournalEntry(InvalidJournalEntryException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(JournalEntryConflictException.class)
    public ProblemDetail handleJournalEntryConflict(JournalEntryConflictException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
    }

    // NEW (reports): "from" is after "to".
    @ExceptionHandler(InvalidReportPeriodException.class)
    public ProblemDetail handleInvalidReportPeriod(InvalidReportPeriodException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail handleDataIntegrity(DataIntegrityViolationException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "The request conflicts with existing data. Please try again.");
    }

    // NEW: @Valid rejected one or more fields -> 400 with {"errors": {"field": "message"}}
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException ex) {
        // LinkedHashMap keeps the fields in the order Spring reported them.
        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            // putIfAbsent: if one field breaks two rules, show only the first message.
            errors.putIfAbsent(error.getField(), error.getDefaultMessage());
        }

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                "One or more fields are invalid.");
        // setProperty adds an extra key to the JSON next to status/title/detail.
        problem.setProperty("errors", errors);
        return problem;
    }

    // NEW: the body isn't readable JSON (syntax error, wrong type like "parentId": "abc").
    // Like the 409 above, we don't echo ex.getMessage(): it names internal Java classes.
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadableBody(HttpMessageNotReadableException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                "Request body is missing or is not valid JSON.");
    }
}
