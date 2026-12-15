CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    Created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version       BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE accounts (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id   BIGINT       NOT NULL REFERENCES users (id),
    parent_id  BIGINT       REFERENCES accounts (id),
    code       VARCHAR(20)  NOT NULL,
    name       VARCHAR(255) NOT NULL,
    type       VARCHAR(20)  NOT NULL,
    is_system  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version    BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_accounts_owner_code UNIQUE (owner_id, code),
    CONSTRAINT ck_accounts_type
        CHECK ( type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'))
);

CREATE INDEX idx_accounts_owner ON accounts (owner_id);
CREATE INDEX idx_accounts_parent ON accounts (parent_id);