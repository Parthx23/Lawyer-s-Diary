CREATE TABLE IF NOT EXISTS case_files (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    hearing_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    media_type VARCHAR(100) NOT NULL,
    size_bytes INT UNSIGNED NOT NULL,
    contents MEDIUMBLOB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_case_files_hearing (hearing_id, id),
    CONSTRAINT fk_case_files_hearing FOREIGN KEY (hearing_id) REFERENCES diary_entries(id) ON DELETE RESTRICT
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
