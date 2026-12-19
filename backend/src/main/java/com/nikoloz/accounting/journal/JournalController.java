package com.nikoloz.accounting.journal;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/journal-entries")
@RequiredArgsConstructor
public class JournalController {

    private final JournalService journalService;

    // POST /api/journal-entries -> 201 with the posted entry and its lines.
    // @Valid checks the request (and, through @Valid on the list, every line) first.
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public JournalEntryResponse create(@AuthenticationPrincipal Jwt jwt,
                                       @Valid @RequestBody CreateJournalEntryRequest request) {
        return journalService.create(ownerId(jwt), request);
    }

    // NEW: GET /api/journal-entries?from=2026-01-01&to=2026-12-31 -> 200, newest first.
    // Both dates are optional. @DateTimeFormat(iso = DATE) means "expect 2026-12-19".
    @GetMapping
    public List<JournalEntryResponse> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return journalService.list(ownerId(jwt), from, to);
    }

    // NEW: GET /api/journal-entries/42 -> 200, or 404 if it isn't yours.
    @GetMapping("/{id}")
    public JournalEntryResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return journalService.get(ownerId(jwt), id);
    }

    // NEW: POST /api/journal-entries/42/reverse -> 201 with the NEW (reversing) entry.
    // POST, not DELETE or PUT: we create something new; nothing is removed or edited.
    @PostMapping("/{id}/reverse")
    @ResponseStatus(HttpStatus.CREATED)
    public JournalEntryResponse reverse(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return journalService.reverse(ownerId(jwt), id);
    }

    // The owner always comes from the signed token, never from the request body.
    private static Long ownerId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
