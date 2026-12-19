package com.nikoloz.accounting.journal;

import com.nikoloz.accounting.account.Account;
import com.nikoloz.accounting.account.AccountNotFoundException;
import com.nikoloz.accounting.account.AccountRepository;
import com.nikoloz.accounting.auth.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class JournalService {

    // Used when the client leaves out "from" or "to": wide enough to mean "no limit".
    private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);
    private static final LocalDate LATEST = LocalDate.of(9999, 12, 31);

    private final JournalEntryRepository journalEntryRepository;
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;

    // One transaction: the entry and all its lines are saved together, or nothing is.
    @Transactional
    public JournalEntryResponse create(Long ownerId, CreateJournalEntryRequest request) {
        // getReferenceById makes a placeholder User with just the id: no SELECT needed,
        // because we only need the id for owner_id. The JWT already proved the user exists.
        JournalEntry entry = new JournalEntry(
                userRepository.getReferenceById(ownerId),
                request.entryDate(),
                request.description().trim(),
                null);                                   // a normal entry, not a reversal

        BigDecimal totalDebit = BigDecimal.ZERO;
        BigDecimal totalCredit = BigDecimal.ZERO;

        List<JournalLineRequest> lines = request.lines();
        for (int i = 0; i < lines.size(); i++) {
            JournalLineRequest line = lines.get(i);
            int lineNo = i + 1;                          // humans count from 1

            BigDecimal debit = toMoney(line.debit());
            BigDecimal credit = toMoney(line.credit());

            // 1. Exactly one side. signum() is 1 for positive, 0 for zero.
            //    Both > 0 or both = 0 means the two "is positive" answers are equal. -> 400
            if ((debit.signum() > 0) == (credit.signum() > 0)) {
                throw new InvalidJournalEntryException("Line " + lineNo
                        + ": enter either a debit or a credit (not both, not neither).");
            }

            // 2. The account must be ours. Someone else's id looks like it doesn't exist. -> 404
            Account account = accountRepository.findByIdAndOwnerId(line.accountId(), ownerId)
                    .orElseThrow(() -> new AccountNotFoundException(line.accountId()));

            // 3. Leaf-only posting: parents get their totals by adding up children. -> 400
            if (accountRepository.existsByParentId(account.getId())) {
                throw new InvalidJournalEntryException("Line " + lineNo + ": account "
                        + account.getCode() + " has sub-accounts. Post to one of them instead.");
            }

            entry.addLine(account, debit, credit);
            totalDebit = totalDebit.add(debit);
            totalCredit = totalCredit.add(credit);
        }

        // 4. The double-entry rule. compareTo, not equals: equals says 100.0 != 100.00. -> 400
        if (totalDebit.compareTo(totalCredit) != 0) {
            throw new InvalidJournalEntryException("Debits (" + totalDebit
                    + ") must equal credits (" + totalCredit + ").");
        }

        // Saving the entry also inserts its lines (cascade = PERSIST).
        return JournalEntryResponse.from(journalEntryRepository.save(entry));
    }

    // NEW: list the caller's entries, optionally only between two dates.
    // readOnly = true: Hibernate skips dirty checking, a small speed-up for pure reads.
    @Transactional(readOnly = true)
    public List<JournalEntryResponse> list(Long ownerId, LocalDate from, LocalDate to) {
        return journalEntryRepository
                .findAllByOwnerIdAndEntryDateBetweenOrderByEntryDateDescIdDesc(
                        ownerId,
                        from == null ? EARLIEST : from,
                        to == null ? LATEST : to)
                .stream()
                .map(JournalEntryResponse::from)
                .toList();
    }

    // NEW: one entry. Unknown id and another user's id both give 404.
    @Transactional(readOnly = true)
    public JournalEntryResponse get(Long ownerId, Long id) {
        return journalEntryRepository.findByIdAndOwnerId(id, ownerId)
                .map(JournalEntryResponse::from)
                .orElseThrow(() -> new JournalEntryNotFoundException(id));
    }

    // A missing side counts as 0. setScale(2) turns 100 into 100.00, so the response always
    // shows 2 decimals. It never needs to round, because @Digits already refused 10.005.
    private static BigDecimal toMoney(BigDecimal amount) {
        return amount == null ? BigDecimal.ZERO.setScale(2) : amount.setScale(2);
    }
}
