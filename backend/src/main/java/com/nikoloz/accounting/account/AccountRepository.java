package com.nikoloz.accounting.account;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {
    List<Account> findAllByOwnerIdOrderByCode(Long ownerId);

    Optional<Account> findByIdAndOwnerId(Long id, Long ownerId);

    boolean existsByOwnerIdAndCode(Long ownerId, String code);
}
