package com.nikoloz.accounting.report;

import com.nikoloz.accounting.account.Account;
import com.nikoloz.accounting.account.AccountNotFoundException;
import com.nikoloz.accounting.account.AccountRepository;
import com.nikoloz.accounting.account.AccountType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)   // reports only read; readOnly lets Hibernate skip dirty checks
public class ReportService {

    private final AccountRepository accountRepository;
    private final BalanceQuery balanceQuery;

    // Every account's totals from the first entry up to asOf (inclusive).
    // asOf null = today. includeZero false = hide accounts that have no lines at all.
    public TrialBalanceResponse trialBalance(Long ownerId, LocalDate asOf, boolean includeZero) {
        LocalDate date = asOf != null ? asOf : LocalDate.now();
        List<Account> accounts = accountRepository.findAllByOwnerIdOrderByCode(ownerId);
        Map<Long, DebitCredit> totals = balanceQuery.rolledUpTotals(ownerId, null, date);
        Set<Long> parentIds = parentIds(accounts);

        List<TrialBalanceRow> rows = new ArrayList<>();
        BigDecimal totalDebit = BigDecimal.ZERO;
        BigDecimal totalCredit = BigDecimal.ZERO;

        for (Account account : accounts) {
            DebitCredit dc = totals.getOrDefault(account.getId(), DebitCredit.ZERO);
            boolean leaf = !parentIds.contains(account.getId());
            if (leaf) {
                totalDebit = totalDebit.add(dc.debit());
                totalCredit = totalCredit.add(dc.credit());
            }
            if (includeZero || totals.containsKey(account.getId())) {
                rows.add(new TrialBalanceRow(
                        account.getId(), account.getCode(), account.getNameEn(), account.getNameKa(),
                        account.getType(), parentIdOf(account), leaf,
                        dc.debit(), dc.credit(), dc.balanceFor(account.getType())));
            }
        }
        return new TrialBalanceResponse(date, rows, totalDebit, totalCredit,
                totalDebit.compareTo(totalCredit) == 0);
    }

    // NEW: the general ledger of one account between from and to (both optional).
    // For a parent account it includes the lines of every sub-account below it.
    public GeneralLedgerResponse generalLedger(Long ownerId, Long accountId, LocalDate from, LocalDate to) {
        LocalDate end = to != null ? to : LocalDate.now();
        checkPeriod(from, end);
        // Unknown id and another user's id both give 404, like everywhere else.
        Account account = accountRepository.findByIdAndOwnerId(accountId, ownerId)
                .orElseThrow(() -> new AccountNotFoundException(accountId));
        AccountType type = account.getType();

        // Opening balance = everything before "from", reusing the 4.1 engine.
        // No "from" means we start at the very first entry, so there is nothing before it.
        BigDecimal opening = BigDecimal.ZERO;
        if (from != null) {
            opening = balanceQuery.rolledUpTotals(ownerId, null, from.minusDays(1))
                    .getOrDefault(accountId, DebitCredit.ZERO)
                    .balanceFor(type);
        }

        // Walk the lines oldest first, keeping a running balance.
        List<GeneralLedgerLine> lines = new ArrayList<>();
        BigDecimal running = opening;
        BigDecimal totalDebit = BigDecimal.ZERO;
        BigDecimal totalCredit = BigDecimal.ZERO;
        for (BalanceQuery.LedgerLine l : balanceQuery.ledgerLines(ownerId, accountId, from, end)) {
            running = running.add(new DebitCredit(l.debit(), l.credit()).balanceFor(type));
            totalDebit = totalDebit.add(l.debit());
            totalCredit = totalCredit.add(l.credit());
            lines.add(new GeneralLedgerLine(l.entryId(), l.entryDate(), l.description(), l.lineNo(),
                    l.accountId(), l.accountCode(), l.debit(), l.credit(), running));
        }

        return new GeneralLedgerResponse(account.getId(), account.getCode(), account.getNameEn(),
                account.getNameKa(), type, from, end, opening, lines, totalDebit, totalCredit, running);
    }

    // NEW: the income statement (profit and loss) between from and to.
    // Sections are the top-level REVENUE and EXPENSE accounts: 6000, 7000, 8000 and 9000.
    public IncomeStatementResponse incomeStatement(Long ownerId, LocalDate from, LocalDate to,
                                                   boolean includeZero) {
        LocalDate end = to != null ? to : LocalDate.now();
        checkPeriod(from, end);
        List<Account> accounts = accountRepository.findAllByOwnerIdOrderByCode(ownerId);
        Map<Long, DebitCredit> totals = balanceQuery.rolledUpTotals(ownerId, from, end);

        List<ReportSection> sections = sections(accounts, totals, includeZero,
                top -> top.getType() == AccountType.REVENUE || top.getType() == AccountType.EXPENSE);

        // Income and expenses are added up from LEAF lines, by each leaf's own type.
        // The folders 8000 and 9000 hold both income and expenses, so their section
        // totals are a net figure and can't simply be called "income" or "expense".
        BigDecimal income = BigDecimal.ZERO;
        BigDecimal expenses = BigDecimal.ZERO;
        for (ReportSection section : sections) {
            for (ReportLine line : section.lines()) {
                if (line.leaf() && line.type() == AccountType.REVENUE) {
                    income = income.add(line.amount());
                } else if (line.leaf() && line.type() == AccountType.EXPENSE) {
                    expenses = expenses.add(line.amount());
                }
            }
        }
        return new IncomeStatementResponse(from, end, sections, income, expenses, income.subtract(expenses));
    }

    // NEW: the balance sheet on one date (asOf null = today).
    public BalanceSheetResponse balanceSheet(Long ownerId, LocalDate asOf, boolean includeZero) {
        LocalDate date = asOf != null ? asOf : LocalDate.now();
        List<Account> accounts = accountRepository.findAllByOwnerIdOrderByCode(ownerId);
        // Balance sheet amounts are "everything ever posted up to this date", so from = null.
        Map<Long, DebitCredit> totals = balanceQuery.rolledUpTotals(ownerId, null, date);

        List<ReportSection> all = sections(accounts, totals, includeZero, top -> true);
        List<ReportSection> assets = ofType(all, AccountType.ASSET);
        List<ReportSection> liabilities = ofType(all, AccountType.LIABILITY);
        List<ReportSection> equity = ofType(all, AccountType.EQUITY);

        // Profit = credits - debits of every income and expense account. The top-level
        // sections 6000-9000 already hold the rolled-up totals of everything below them.
        BigDecimal profit = BigDecimal.ZERO;
        for (ReportSection section : all) {
            if (section.type() == AccountType.REVENUE || section.type() == AccountType.EXPENSE) {
                DebitCredit dc = totals.getOrDefault(section.accountId(), DebitCredit.ZERO);
                profit = profit.add(dc.credit()).subtract(dc.debit());
            }
        }

        BigDecimal totalAssets = sum(assets);
        BigDecimal totalLiabilities = sum(liabilities);
        BigDecimal totalEquity = sum(equity).add(profit);
        BigDecimal liabilitiesAndEquity = totalLiabilities.add(totalEquity);
        return new BalanceSheetResponse(date, assets, liabilities, equity, totalAssets, totalLiabilities,
                profit, totalEquity, liabilitiesAndEquity, totalAssets.compareTo(liabilitiesAndEquity) == 0);
    }

    private static List<ReportSection> ofType(List<ReportSection> sections, AccountType type) {
        return sections.stream().filter(section -> section.type() == type).toList();
    }

    private static BigDecimal sum(List<ReportSection> sections) {
        return sections.stream().map(ReportSection::total).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    // NEW: groups accounts under their top-level account (1000, 2000, ... 9000).
    // Only top-level accounts that pass "include" become sections, in code order.
    // A section's total is its top-level account's rolled-up amount (thanks to 4.1).
    private static List<ReportSection> sections(List<Account> accounts, Map<Long, DebitCredit> totals,
                                                boolean includeZero, Predicate<Account> include) {
        Map<Long, Account> byId = new HashMap<>();
        for (Account account : accounts) {
            byId.put(account.getId(), account);
        }
        Set<Long> parentIds = parentIds(accounts);

        // LinkedHashMap keeps the sections in code order (accounts are sorted by code).
        Map<Long, List<ReportLine>> linesByTop = new LinkedHashMap<>();
        for (Account account : accounts) {
            if (account.getParent() == null && include.test(account)) {
                linesByTop.put(account.getId(), new ArrayList<>());
            }
        }
        for (Account account : accounts) {
            if (account.getParent() == null) {
                continue;   // top-level accounts are section headers, not lines
            }
            List<ReportLine> lines = linesByTop.get(topLevelOf(account, byId).getId());
            if (lines != null && (includeZero || totals.containsKey(account.getId()))) {
                DebitCredit dc = totals.getOrDefault(account.getId(), DebitCredit.ZERO);
                lines.add(new ReportLine(account.getId(), account.getCode(), account.getNameEn(),
                        account.getNameKa(), account.getType(), parentIdOf(account),
                        !parentIds.contains(account.getId()), dc.balanceFor(account.getType())));
            }
        }

        List<ReportSection> sections = new ArrayList<>();
        for (Map.Entry<Long, List<ReportLine>> entry : linesByTop.entrySet()) {
            Account top = byId.get(entry.getKey());
            BigDecimal total = totals.getOrDefault(top.getId(), DebitCredit.ZERO).balanceFor(top.getType());
            sections.add(new ReportSection(top.getId(), top.getCode(), top.getNameEn(), top.getNameKa(),
                    top.getType(), total, entry.getValue()));
        }
        return sections;
    }

    // Shared by every report that takes a period: "from" may not be after "to".
    private static void checkPeriod(LocalDate from, LocalDate to) {
        if (from != null && from.isAfter(to)) {
            throw new InvalidReportPeriodException("'from' (" + from + ") must not be after 'to' (" + to + ").");
        }
    }

    // Climbs parent by parent until it reaches an account with no parent.
    private static Account topLevelOf(Account account, Map<Long, Account> byId) {
        Account current = account;
        while (current.getParent() != null) {
            current = byId.get(current.getParent().getId());
        }
        return current;
    }

    // Ids of every account that has at least one sub-account. Built once,
    // instead of asking the database "does this one have children?" 206 times.
    private static Set<Long> parentIds(List<Account> accounts) {
        Set<Long> ids = new HashSet<>();
        for (Account account : accounts) {
            Long parentId = parentIdOf(account);
            if (parentId != null) {
                ids.add(parentId);
            }
        }
        return ids;
    }

    private static Long parentIdOf(Account account) {
        return account.getParent() == null ? null : account.getParent().getId();
    }
}
