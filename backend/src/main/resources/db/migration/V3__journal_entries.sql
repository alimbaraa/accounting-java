-- One row per journal entry (the "header").
CREATE TABLE journal_entries (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id       BIGINT       NOT NULL REFERENCES users (id),
    entry_date     DATE         NOT NULL,
    description    VARCHAR(500) NOT NULL,
    reversal_of_id BIGINT       REFERENCES journal_entries (id),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version        BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_journal_entries_reversal_of UNIQUE (reversal_of_id)
);

CREATE INDEX idx_journal_entries_owner_date ON journal_entries (owner_id, entry_date);

-- One row per debit or credit inside an entry.
CREATE TABLE journal_lines (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entry_id   BIGINT         NOT NULL REFERENCES journal_entries (id),
    account_id BIGINT         NOT NULL REFERENCES accounts (id),
    line_no    INT            NOT NULL,
    debit      NUMERIC(15, 2) NOT NULL DEFAULT 0,
    credit     NUMERIC(15, 2) NOT NULL DEFAULT 0,
    CONSTRAINT uq_journal_lines_entry_line UNIQUE (entry_id, line_no),
    CONSTRAINT ck_journal_lines_one_side
        CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
);

CREATE INDEX idx_journal_lines_account ON journal_lines (account_id);
