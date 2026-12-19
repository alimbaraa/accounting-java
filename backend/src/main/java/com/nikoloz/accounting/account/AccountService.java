package com.nikoloz.accounting.account;

import com.nikoloz.accounting.journal.JournalLineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AccountService {

    // Mixed folders whose stored type is only a placeholder (see design doc, question 2).
    private static final Set<String> BLOCKED_PARENT_CODES = Set.of("8000", "9000", "9100");
    private static final int MAX_CHILDREN = 9999;   // the counter has 4 digits
    private static final int MAX_CODE_LENGTH = 20;  // accounts.code is VARCHAR(20)

    private final AccountRepository accountRepository;
    private final JournalLineRepository journalLineRepository;   // NEW (step 3.8)

    @Transactional(readOnly = true)
    public List<AccountResponse> list(Long ownerId) {
        return accountRepository.findAllByOwnerIdOrderByCode(ownerId)
                .stream()
                .map(AccountResponse::from)
                .toList();
    }

    // One transaction: all the checks and the insert succeed together or not at all.
    @Transactional
    public AccountResponse create(Long ownerId, CreateAccountRequest request) {
        // 1. Load the parent, but only if it belongs to this user. Otherwise 404.
        Account parent = accountRepository.findByIdAndOwnerId(request.parentId(), ownerId)
                .orElseThrow(() -> new AccountNotFoundException(request.parentId()));

        // 2. Refuse top-level headers (1000, 2000, ...) and the mixed folders. -> 400
        if (parent.getParent() == null || BLOCKED_PARENT_CODES.contains(parent.getCode())) {
            throw new InvalidParentAccountException("Sub-accounts can't be added directly under "
                    + parent.getCode() + ". Choose a more specific account.");
        }

        // NEW 2b. Leaf-only posting, other direction: if the parent already has journal lines,
        //         a child would turn it into a parent that holds postings. -> 400
        if (journalLineRepository.existsByAccountId(parent.getId())) {
            throw new InvalidParentAccountException("Account " + parent.getCode()
                    + " already has journal entries, so it can't get sub-accounts.");
        }

        // 3. Names: trim spaces, then check siblings. -> 409
        String nameEn = request.nameEn().trim();
        String nameKa = request.nameKa().trim();
        if (accountRepository.existsByOwnerIdAndParentIdAndNameEnIgnoreCase(ownerId, parent.getId(), nameEn)) {
            throw new DuplicateAccountNameException(nameEn);
        }
        if (accountRepository.existsByOwnerIdAndParentIdAndNameKaIgnoreCase(ownerId, parent.getId(), nameKa)) {
            throw new DuplicateAccountNameException(nameKa);
        }

        // 4. Generate the code, e.g. "1110 0003".
        String code = nextChildCode(ownerId, parent);

        // 5. Build and save. Owner comes from the parent (already proven to be ours),
        //    type is inherited, system = false because the user created it.
        Account account = new Account(parent.getOwner(), code, nameEn, nameKa, parent.getType(), false);
        account.setParent(parent);
        return AccountResponse.from(accountRepository.save(account));
    }

    // "Highest + 1", not "count + 1": after a delete, a count would reuse a code still in use.
    private String nextChildCode(Long ownerId, Account parent) {
        int next = accountRepository
                .findTopByOwnerIdAndParentIdAndSystemFalseOrderByCodeDesc(ownerId, parent.getId())
                .map(last -> {
                    String lastCode = last.getCode();
                    return Integer.parseInt(lastCode.substring(lastCode.length() - 4)) + 1;
                })
                .orElse(1);                       // no custom child yet -> 0001

        if (next > MAX_CHILDREN) {
            throw new InvalidParentAccountException(parent.getCode() + " already has " + MAX_CHILDREN + " sub-accounts.");
        }

        String code = parent.getCode() + " " + String.format("%04d", next);
        if (code.length() > MAX_CODE_LENGTH) {    // 4th custom level: "1110 0001 0001 0001 0001"
            throw new InvalidParentAccountException("Accounts can't be nested this deep.");
        }
        return code;
    }
}
