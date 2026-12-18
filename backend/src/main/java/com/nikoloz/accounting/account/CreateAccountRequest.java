package com.nikoloz.accounting.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// What the client sends: which parent, and the two names. Same style as RegisterRequest.
public record CreateAccountRequest(
        @NotNull Long parentId,
        @NotBlank @Size(max = 255) String nameEn,
        @NotBlank @Size(max = 255) String nameKa
) {
}
