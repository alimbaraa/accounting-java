package com.nikoloz.accounting.report;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

// The "balance engine" every report uses. Plain SQL through JdbcClient instead of JPA,
// because this is a read-only report query that returns numbers, not entities.
@Repository
public class BalanceQuery {

    // Step 1 (ancestry): pair every account with itself AND each of its parents, grandparents, ...
    //   For 1110 that gives (1110,1110), (1110,1100), (1110,1000). WITH RECURSIVE keeps
    //   joining one level up until parent_id is null.
    // Step 2 (leaf_totals): sum debits and credits per account, only this owner's entries,
    //   only inside the date range. A null "from" means "from the very beginning".
    // Step 3: give every account's totals to all of its ancestors and sum them per ancestor.
    //   So a parent's totals = its own lines (none, posting is leaf-only) + all descendants' lines.
    private static final String ROLLED_UP_TOTALS = """
            WITH RECURSIVE ancestry (account_id, ancestor_id) AS (
                SELECT id, id
                FROM accounts
                WHERE owner_id = :ownerId
              UNION ALL
                SELECT an.account_id, a.parent_id
                FROM ancestry an
                JOIN accounts a ON a.id = an.ancestor_id
                WHERE a.parent_id IS NOT NULL
            ),
            leaf_totals AS (
                SELECT l.account_id, SUM(l.debit) AS debit, SUM(l.credit) AS credit
                FROM journal_lines l
                JOIN journal_entries e ON e.id = l.entry_id
                WHERE e.owner_id = :ownerId
                  AND (CAST(:from AS DATE) IS NULL OR e.entry_date >= CAST(:from AS DATE))
                  AND e.entry_date <= :to
                GROUP BY l.account_id
            )
            SELECT an.ancestor_id AS account_id, SUM(t.debit) AS debit, SUM(t.credit) AS credit
            FROM leaf_totals t
            JOIN ancestry an ON an.account_id = t.account_id
            GROUP BY an.ancestor_id
            """;

    // NEW (general ledger): every line posted to one account OR any account below it.
    // "subtree" is a recursive CTE again, this time walking DOWN: start at the account,
    // then keep adding children of what we already have.
    private static final String LEDGER_LINES = """
            WITH RECURSIVE subtree (id) AS (
                SELECT id
                FROM accounts
                WHERE id = :accountId AND owner_id = :ownerId
              UNION ALL
                SELECT a.id
                FROM accounts a
                JOIN subtree s ON a.parent_id = s.id
            )
            SELECT e.id AS entry_id, e.entry_date, e.description, l.line_no,
                   a.id AS account_id, a.code AS account_code, l.debit, l.credit
            FROM journal_lines l
            JOIN subtree s ON s.id = l.account_id
            JOIN accounts a ON a.id = l.account_id
            JOIN journal_entries e ON e.id = l.entry_id
            WHERE e.owner_id = :ownerId
              AND (CAST(:from AS DATE) IS NULL OR e.entry_date >= CAST(:from AS DATE))
              AND e.entry_date <= :to
            ORDER BY e.entry_date, e.id, l.line_no
            """;

    // NEW: one row of LEDGER_LINES. accountId/accountCode = the account the line was
    // actually posted to (for a parent's ledger, that's one of its sub-accounts).
    public record LedgerLine(Long entryId, LocalDate entryDate, String description, int lineNo,
                             Long accountId, String accountCode, BigDecimal debit, BigDecimal credit) {
    }

    private final JdbcClient jdbc;

    public BalanceQuery(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Account id -> rolled-up totals between from and to (both inclusive; from may be null).
    // Accounts with no lines in the range are simply missing; callers use DebitCredit.ZERO.
    public Map<Long, DebitCredit> rolledUpTotals(long ownerId, LocalDate from, LocalDate to) {
        return jdbc.sql(ROLLED_UP_TOTALS)
                .param("ownerId", ownerId)
                .param("from", from)
                .param("to", to)
                .query((rs, rowNum) -> Map.entry(
                        rs.getLong("account_id"),
                        new DebitCredit(rs.getBigDecimal("debit"), rs.getBigDecimal("credit"))))
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    // NEW: lines of the account and all its sub-accounts between from and to, oldest first.
    // query(LedgerLine.class) maps columns to the record by name (entry_id -> entryId).
    public List<LedgerLine> ledgerLines(long ownerId, long accountId, LocalDate from, LocalDate to) {
        return jdbc.sql(LEDGER_LINES)
                .param("ownerId", ownerId)
                .param("accountId", accountId)
                .param("from", from)
                .param("to", to)
                .query(LedgerLine.class)
                .list();
    }
}
