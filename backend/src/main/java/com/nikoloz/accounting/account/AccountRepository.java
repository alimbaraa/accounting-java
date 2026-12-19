package com.nikoloz.accounting.account;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {
    List<Account> findAllByOwnerIdOrderByCode(Long ownerId);

    Optional<Account> findByIdAndOwnerId(Long id, Long ownerId);

    boolean existsByOwnerIdAndCode(Long ownerId, String code);

    // NEW: the custom child with the highest code under a parent, e.g. "1110 0007".
    // Codes are fixed width, so sorting the text descending gives the highest number.
    Optional<Account> findTopByOwnerIdAndParentIdAndSystemFalseOrderByCodeDesc(Long ownerId, Long parentId);

    // NEW: is the name already used by a sibling (system or custom)? Case-insensitive.
    boolean existsByOwnerIdAndParentIdAndNameEnIgnoreCase(Long ownerId, Long parentId, String nameEn);

    boolean existsByOwnerIdAndParentIdAndNameKaIgnoreCase(Long ownerId, Long parentId, String nameKa);

    // NEW (journal): does this account have children? Only leaf accounts may receive journal lines.
    boolean existsByParentId(Long parentId);
}
