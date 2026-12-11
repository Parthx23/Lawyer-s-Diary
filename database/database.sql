CREATE DATABASE IF NOT EXISTS lawyers_diary CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lawyers_diary;

CREATE TABLE IF NOT EXISTS lawyers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS google_accounts (
    google_sub VARBINARY(255) PRIMARY KEY,
    lawyer_id INT NOT NULL UNIQUE,
    CONSTRAINT fk_google_accounts_lawyer FOREIGN KEY (lawyer_id) REFERENCES lawyers(id) ON DELETE CASCADE
);

INSERT IGNORE INTO lawyers (name) VALUES ('Adv. A. Khanna');
SET @default_lawyer_id = (SELECT id FROM lawyers WHERE name = 'Adv. A. Khanna' LIMIT 1);

CREATE TABLE IF NOT EXISTS diary_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    lawyer_id INT NOT NULL,
    client_name VARCHAR(120) NOT NULL,
    case_title VARCHAR(180) NOT NULL,
    case_number VARCHAR(60) NOT NULL DEFAULT '',
    court_name VARCHAR(160) NOT NULL,
    hearing_date DATE NOT NULL,
    hearing_time TIME NOT NULL,
    status ENUM('Upcoming', 'Completed', 'Adjourned') NOT NULL DEFAULT 'Upcoming',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_diary_entries_lawyer FOREIGN KEY (lawyer_id) REFERENCES lawyers(id) ON DELETE CASCADE
);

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

INSERT INTO diary_entries (lawyer_id, client_name, case_title, court_name, hearing_date, hearing_time, status, notes) VALUES
(@default_lawyer_id, 'Aarav Mehta', 'Mehta vs Sharma', 'City Civil Court - Court 4', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:30:00', 'Upcoming', 'Bring the signed property documents.'),
(@default_lawyer_id, 'Nisha Kapoor', 'Kapoor tenancy petition', 'District Court - Court 2', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '12:00:00', 'Upcoming', 'Review the latest rent receipts.'),
(@default_lawyer_id, 'Rohan Das', 'Das vs State', 'High Court - Court 7', DATE_SUB(CURDATE(), INTERVAL 2 DAY), '11:15:00', 'Completed', 'Arguments concluded; order reserved.');
