package com.nikoloz.accounting.journal;

import com.nikoloz.accounting.account.Account;
import com.nikoloz.accounting.account.AccountNotFoundException;
import com.nikoloz.accounting.account.AccountRepository;
import com.nikoloz.accounting.account.AccountType;
import com.nikoloz.accounting.auth.User;
import com.nikoloz.accounting.auth.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JournalServiceTest {

    private static final Long OWNER_ID = 1L;
    private static final LocalDate DATE = LocalDate.of(2026, 12, 19);

    @Mock
    private JournalEntryRepository journalEntryRepository;
    @Mock
    private AccountRepository accountRepository;
    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private JournalService journalService;

    private User owner;
    private Account cash;       // 1110, a leaf
    private Account revenue;    // 6110, a leaf
    private Account cashGroup;  // 1100, has children

    @BeforeEach
    void setUp() {
        owner = new User("test@example.com", "hash");
        cash = account(12L, "1110", AccountType.ASSET);
        revenue = account(60L, "6110", AccountType.REVENUE);
        cashGroup = account(11L, "1100", AccountType.ASSET);
    }

    // ---------- happy path ----------

    @Test
    void balancedEntryIsSavedWithNumberedLinesAndTwoDecimals() {
        givenOwner();
        givenLeaf(cash);
        givenLeaf(revenue);
        givenSaveReturnsItsArgument();

        JournalEntryResponse result = journalService.create(OWNER_ID, request(
                line(12L, "100", null),          // debit cash 100
                line(60L, null, "100.00")));     // credit revenue 100.00

        assertThat(result.lines()).hasSize(2);
        assertThat(result.lines().get(0).lineNo()).isEqualTo(1);
        assertThat(result.lines().get(0).accountCode()).isEqualTo("1110");
        assertThat(result.lines().get(0).debit()).isEqualByComparingTo("100");
        assertThat(result.lines().get(0).debit().scale()).isEqualTo(2);   // "100" became 100.00
        assertThat(result.lines().get(0).credit()).isEqualByComparingTo("0");
        assertThat(result.lines().get(1).lineNo()).isEqualTo(2);
        assertThat(result.total()).isEqualByComparingTo("100");
        assertThat(result.description()).isEqualTo("Cash sale");          // trimmed
        assertThat(result.reversalOfId()).isNull();
    }

    @Test
    void severalLinesOnEachSideCanBalance() {
        givenOwner();
        givenLeaf(cash);
        givenLeaf(revenue);
        givenSaveReturnsItsArgument();

        JournalEntryResponse result = journalService.create(OWNER_ID, request(
                line(12L, "70.50", null),
                line(12L, "29.50", null),
                line(60L, null, "100")));

        assertThat(result.total()).isEqualByComparingTo("100.00");
    }

    // ---------- rule: debits = credits ----------

    @Test
    void unbalancedEntryIsRefused() {
        givenOwner();
        givenLeaf(cash);
        givenLeaf(revenue);

        assertThatThrownBy(() -> journalService.create(OWNER_ID, request(
                line(12L, "100", null),
                line(60L, null, "99.99"))))
                .isInstanceOf(InvalidJournalEntryException.class)
                .hasMessageContaining("must equal");
        verify(journalEntryRepository, never()).save(any());
    }

    // ---------- rule: exactly one side per line ----------

    @Test
    void lineWithBothSidesIsRefused() {
        givenOwner();

        assertThatThrownBy(() -> journalService.create(OWNER_ID, request(
                line(12L, "100", "100"),
                line(60L, null, "100"))))
                .isInstanceOf(InvalidJournalEntryException.class)
                .hasMessageContaining("Line 1");
        verify(journalEntryRepository, never()).save(any());
    }

    @Test
    void lineWithNeitherSideIsRefused() {
        givenOwner();
        givenLeaf(cash);

        assertThatThrownBy(() -> journalService.create(OWNER_ID, request(
                line(12L, "100", null),
                line(60L, "0", null))))
                .isInstanceOf(InvalidJournalEntryException.class)
                .hasMessageContaining("Line 2");
        verify(journalEntryRepository, never()).save(any());
    }

    // ---------- rule: accounts must be ours ----------

    @Test
    void unknownOrOtherUsersAccountGives404() {
        givenOwner();
        when(accountRepository.findByIdAndOwnerId(999L, OWNER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> journalService.create(OWNER_ID, request(
                line(999L, "100", null),
                line(60L, null, "100"))))
                .isInstanceOf(AccountNotFoundException.class);
        verify(journalEntryRepository, never()).save(any());
    }

    // ---------- rule: leaf-only posting ----------

    @Test
    void postingToParentAccountIsRefused() {
        givenOwner();
        when(accountRepository.findByIdAndOwnerId(11L, OWNER_ID)).thenReturn(Optional.of(cashGroup));
        when(accountRepository.existsByParentId(11L)).thenReturn(true);

        assertThatThrownBy(() -> journalService.create(OWNER_ID, request(
                line(11L, "100", null),
                line(60L, null, "100"))))
                .isInstanceOf(InvalidJournalEntryException.class)
                .hasMessageContaining("1100 has sub-accounts");
        verify(journalEntryRepository, never()).save(any());
    }

    // ---------- reverse ----------

    @Test
    void reverseSwapsSidesAndLinksToOriginal() {
        JournalEntry original = postedEntry(42L);
        when(journalEntryRepository.findByIdAndOwnerId(42L, OWNER_ID)).thenReturn(Optional.of(original));
        when(journalEntryRepository.existsByReversalOfId(42L)).thenReturn(false);
        givenSaveReturnsItsArgument();

        JournalEntryResponse result = journalService.reverse(OWNER_ID, 42L);

        assertThat(result.reversalOfId()).isEqualTo(42L);
        assertThat(result.entryDate()).isEqualTo(LocalDate.now());
        assertThat(result.description()).isEqualTo("Reversal of entry #42: Cash sale");
        // Original: debit cash 100 / credit revenue 100. Reversal: the other way round.
        assertThat(result.lines().get(0).accountCode()).isEqualTo("1110");
        assertThat(result.lines().get(0).debit()).isEqualByComparingTo("0");
        assertThat(result.lines().get(0).credit()).isEqualByComparingTo("100");
        assertThat(result.lines().get(1).accountCode()).isEqualTo("6110");
        assertThat(result.lines().get(1).debit()).isEqualByComparingTo("100");
        assertThat(result.total()).isEqualByComparingTo("100");
    }

    @Test
    void reversingTwiceIsRefused() {
        when(journalEntryRepository.findByIdAndOwnerId(42L, OWNER_ID)).thenReturn(Optional.of(postedEntry(42L)));
        when(journalEntryRepository.existsByReversalOfId(42L)).thenReturn(true);

        assertThatThrownBy(() -> journalService.reverse(OWNER_ID, 42L))
                .isInstanceOf(JournalEntryConflictException.class)
                .hasMessageContaining("already been reversed");
        verify(journalEntryRepository, never()).save(any());
    }

    @Test
    void reversingAReversalIsRefused() {
        JournalEntry reversal = new JournalEntry(owner, DATE, "Reversal of entry #42: Cash sale", postedEntry(42L));
        when(journalEntryRepository.findByIdAndOwnerId(43L, OWNER_ID)).thenReturn(Optional.of(reversal));

        assertThatThrownBy(() -> journalService.reverse(OWNER_ID, 43L))
                .isInstanceOf(JournalEntryConflictException.class)
                .hasMessageContaining("itself a reversal");
        verify(journalEntryRepository, never()).save(any());
    }

    @Test
    void reversingUnknownOrOtherUsersEntryGives404() {
        when(journalEntryRepository.findByIdAndOwnerId(999L, OWNER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> journalService.reverse(OWNER_ID, 999L))
                .isInstanceOf(JournalEntryNotFoundException.class);
    }

    // ---------- helpers ----------

    // A saved entry: debit 1110 Cash 100, credit 6110 Revenue 100. The id is set by hand
    // with ReflectionTestUtils, because JournalEntry has no setters (on purpose).
    private JournalEntry postedEntry(Long id) {
        JournalEntry entry = new JournalEntry(owner, DATE, "Cash sale", null);
        entry.addLine(cash, new BigDecimal("100.00"), new BigDecimal("0.00"));
        entry.addLine(revenue, new BigDecimal("0.00"), new BigDecimal("100.00"));
        ReflectionTestUtils.setField(entry, "id", id);
        return entry;
    }

    private Account account(Long id, String code, AccountType type) {
        Account a = new Account(owner, code, "Name " + code, "სახელი " + code, type, true);
        a.setId(id);
        return a;
    }

    private static JournalLineRequest line(Long accountId, String debit, String credit) {
        return new JournalLineRequest(accountId,
                debit == null ? null : new BigDecimal(debit),
                credit == null ? null : new BigDecimal(credit));
    }

    private static CreateJournalEntryRequest request(JournalLineRequest... lines) {
        return new CreateJournalEntryRequest(DATE, "  Cash sale  ", List.of(lines));
    }

    private void givenOwner() {
        when(userRepository.getReferenceById(OWNER_ID)).thenReturn(owner);
    }

    private void givenLeaf(Account account) {
        when(accountRepository.findByIdAndOwnerId(account.getId(), OWNER_ID)).thenReturn(Optional.of(account));
        when(accountRepository.existsByParentId(account.getId())).thenReturn(false);
    }

    private void givenSaveReturnsItsArgument() {
        when(journalEntryRepository.save(any(JournalEntry.class))).thenAnswer(call -> call.getArgument(0));
    }
}
