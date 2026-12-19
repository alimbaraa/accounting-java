package com.nikoloz.accounting.report;

import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

// Read-only report endpoints. Every report is for the logged-in user only.
@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;

    // GET /api/reports/trial-balance?asOf=2026-12-31&includeZero=true
    // Both parameters are optional: asOf defaults to today, includeZero to false.
    @GetMapping("/trial-balance")
    public TrialBalanceResponse trialBalance(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOf,
            @RequestParam(defaultValue = "false") boolean includeZero) {
        return reportService.trialBalance(ownerId(jwt), asOf, includeZero);
    }

    // NEW: GET /api/reports/general-ledger?accountId=12&from=2026-01-01&to=2026-12-31
    // accountId is required (400 without it); the dates are optional.
    @GetMapping("/general-ledger")
    public GeneralLedgerResponse generalLedger(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam Long accountId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return reportService.generalLedger(ownerId(jwt), accountId, from, to);
    }

    // NEW: GET /api/reports/income-statement?from=2026-01-01&to=2026-12-31&includeZero=true
    // All three are optional: from = since the first entry, to = today, includeZero = false.
    @GetMapping("/income-statement")
    public IncomeStatementResponse incomeStatement(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "false") boolean includeZero) {
        return reportService.incomeStatement(ownerId(jwt), from, to, includeZero);
    }

    // NEW: GET /api/reports/balance-sheet?asOf=2026-12-31&includeZero=true
    // Both optional: asOf = today, includeZero = false.
    @GetMapping("/balance-sheet")
    public BalanceSheetResponse balanceSheet(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOf,
            @RequestParam(defaultValue = "false") boolean includeZero) {
        return reportService.balanceSheet(ownerId(jwt), asOf, includeZero);
    }

    // The owner always comes from the signed token, never from the request.
    private static Long ownerId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
