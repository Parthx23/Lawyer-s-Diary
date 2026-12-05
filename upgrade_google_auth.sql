USE lawyers_diary;

CREATE TABLE IF NOT EXISTS google_accounts (
    google_sub VARBINARY(255) PRIMARY KEY,
    lawyer_id INT NOT NULL UNIQUE,
    CONSTRAINT fk_google_accounts_lawyer FOREIGN KEY (lawyer_id) REFERENCES lawyers(id) ON DELETE CASCADE
);
