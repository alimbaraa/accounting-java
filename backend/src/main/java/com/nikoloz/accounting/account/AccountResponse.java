package com.nikoloz.accounting.account;

// One account as the API returns it. Flat: the frontend builds the tree from parentId.
public record AccountResponse(
        Long id,
        String code,
        String nameEn,
        String nameKa,
        AccountType type,   // Jackson writes enums as their name: "ASSET"
        Long parentId,      // null for top-level accounts (1000, 2000, ...)
        boolean system      // true = seeded, can't be renamed or deleted
) {

    public static AccountResponse from(Account account) {
        // getParent() is a LAZY proxy. Asking a Hibernate proxy for its id
        // does NOT run an extra SQL query: the id is already known from parent_id.
        Long parentId = account.getParent() == null ? null : account.getParent().getId();

        return new AccountResponse(
                account.getId(),
                account.getCode(),
                account.getNameEn(),
                account.getNameKa(),
                account.getType(),
                parentId,
                account.isSystem()   // Lombok names a boolean getter isX, not getX
        );
    }
}
