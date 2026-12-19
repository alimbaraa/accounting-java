package com.nikoloz.accounting.account;

import com.nikoloz.accounting.auth.User;
import com.nikoloz.accounting.journal.JournalLineRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)   // lets Mockito create the @Mock / @InjectMocks fields
class AccountServiceTest {

    private static final Long OWNER_ID = 1L;

    @Mock
    private AccountRepository accountRepository;     // fake: returns only what we tell it

    @Mock
    private JournalLineRepository journalLineRepository;  // NEW: answers false unless a test says otherwise

    @InjectMocks
    private AccountService accountService;           // real service, built with the fake repo

    private User owner;
    private Account cashLocal1110;                   // a normal system account: 1000 > 1100 > 1110

    @BeforeEach                                      // runs before EACH test: fresh objects every time
    void setUp() {
        owner = new User("test@example.com", "hash");
        Account header1000 = account(10L, "1000", null, true);
        Account cash1100 = account(11L, "1100", header1000, true);
        cashLocal1110 = account(12L, "1110", cash1100, true);
    }

    // ---------- happy paths ----------

    @Test
    void firstCustomChildGetsCode0001AndInheritsType() {
        givenParent(cashLocal1110);
        givenHighestCustomChild(cashLocal1110, null);    // no custom child yet
        givenSaveReturnsItsArgument();

        AccountResponse result = accountService.create(OWNER_ID,
                new CreateAccountRequest(12L, "  TBC Bank GEL  ", "თიბისი ბანკი"));

        assertThat(result.code()).isEqualTo("1110 0001");
        assertThat(result.nameEn()).isEqualTo("TBC Bank GEL");   // spaces trimmed
        assertThat(result.type()).isEqualTo(AccountType.ASSET);  // inherited from 1110
        assertThat(result.parentId()).isEqualTo(12L);
        assertThat(result.system()).isFalse();
    }

    @Test
    void nextCodeIsHighestPlusOne() {
        givenParent(cashLocal1110);
        givenHighestCustomChild(cashLocal1110, "1110 0007");
        givenSaveReturnsItsArgument();

        AccountResponse result = accountService.create(OWNER_ID,
                new CreateAccountRequest(12L, "New bank", "ახალი ბანკი"));

        assertThat(result.code()).isEqualTo("1110 0008");
    }

    @Test
    void customAccountCanHaveCustomChild() {
        Account custom = account(20L, "1110 0001", cashLocal1110, false);
        givenParent(custom);
        givenHighestCustomChild(custom, null);
        givenSaveReturnsItsArgument();

        AccountResponse result = accountService.create(OWNER_ID,
                new CreateAccountRequest(20L, "Salary card", "სახელფასო ბარათი"));

        assertThat(result.code()).isEqualTo("1110 0001 0001");
    }

    // ---------- error paths: each must throw AND never save ----------

    @Test
    void unknownOrForeignParentIsNotFound() {
        when(accountRepository.findByIdAndOwnerId(999L, OWNER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountService.create(OWNER_ID,
                new CreateAccountRequest(999L, "X", "X")))
                .isInstanceOf(AccountNotFoundException.class);
        verify(accountRepository, never()).save(any());
    }

    @Test
    void topLevelHeaderIsRejected() {
        Account header2000 = account(30L, "2000", null, true);
        givenParent(header2000);

        assertThatThrownBy(() -> accountService.create(OWNER_ID,
                new CreateAccountRequest(30L, "X", "X")))
                .isInstanceOf(InvalidParentAccountException.class);
        verify(accountRepository, never()).save(any());
    }

    @Test
    void mixedFolder9100IsRejected() {
        Account header9000 = account(40L, "9000", null, true);
        Account mixed9100 = account(41L, "9100", header9000, true);
        givenParent(mixed9100);

        assertThatThrownBy(() -> accountService.create(OWNER_ID,
                new CreateAccountRequest(41L, "X", "X")))
                .isInstanceOf(InvalidParentAccountException.class);
        verify(accountRepository, never()).save(any());
    }

    @Test
    void duplicateSiblingNameIsRejected() {
        givenParent(cashLocal1110);
        when(accountRepository.existsByOwnerIdAndParentIdAndNameEnIgnoreCase(OWNER_ID, 12L, "TBC Bank GEL"))
                .thenReturn(true);

        assertThatThrownBy(() -> accountService.create(OWNER_ID,
                new CreateAccountRequest(12L, "TBC Bank GEL", "თიბისი")))
                .isInstanceOf(DuplicateAccountNameException.class);
        verify(accountRepository, never()).save(any());
    }

    @Test
    void moreThan9999ChildrenIsRejected() {
        givenParent(cashLocal1110);
        givenHighestCustomChild(cashLocal1110, "1110 9999");

        assertThatThrownBy(() -> accountService.create(OWNER_ID,
                new CreateAccountRequest(12L, "X", "X")))
                .isInstanceOf(InvalidParentAccountException.class);
        verify(accountRepository, never()).save(any());
    }

    @Test
    void codeLongerThan20CharactersIsRejected() {
        Account deep = account(50L, "1110 0001 0001 0001", cashLocal1110, false); // 19 chars
        givenParent(deep);
        givenHighestCustomChild(deep, null);

        assertThatThrownBy(() -> accountService.create(OWNER_ID,
                new CreateAccountRequest(50L, "X", "X")))
                .isInstanceOf(InvalidParentAccountException.class);
        verify(accountRepository, never()).save(any());
    }

    // ---------- small helpers so each test reads like a sentence ----------

    @Test
    void parentWithJournalLinesIsRefused() {
        givenParent(cashLocal1110);
        when(journalLineRepository.existsByAccountId(12L)).thenReturn(true);

        assertThatThrownBy(() -> accountService.create(OWNER_ID,
                new CreateAccountRequest(12L, "New bank", "ახალი ბანკი")))
                .isInstanceOf(InvalidParentAccountException.class)
                .hasMessageContaining("already has journal entries");
        verify(accountRepository, never()).save(any());
    }

    private Account account(Long id, String code, Account parent, boolean system) {
        Account a = new Account(owner, code, "Name " + code, "სახელი " + code, AccountType.ASSET, system);
        a.setId(id);          // normally the database sets the id; here we set it by hand
        a.setParent(parent);
        return a;
    }

    private void givenParent(Account parent) {
        when(accountRepository.findByIdAndOwnerId(parent.getId(), OWNER_ID)).thenReturn(Optional.of(parent));
    }

    private void givenHighestCustomChild(Account parent, String code) {
        Optional<Account> last = code == null
                ? Optional.empty()
                : Optional.of(account(99L, code, parent, false));
        when(accountRepository.findTopByOwnerIdAndParentIdAndSystemFalseOrderByCodeDesc(OWNER_ID, parent.getId()))
                .thenReturn(last);
    }

    private void givenSaveReturnsItsArgument() {
        // save(x) normally returns the saved entity; the fake just hands back x.
        when(accountRepository.save(any(Account.class))).thenAnswer(call -> call.getArgument(0));
    }
}
