SET @case_number_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'diary_entries' AND COLUMN_NAME = 'case_number'
);
SET @case_number_ddl = IF(
    @case_number_exists = 0,
    'ALTER TABLE diary_entries ADD COLUMN case_number VARCHAR(60) NOT NULL DEFAULT '''' AFTER case_title',
    'DO 0'
);
PREPARE case_number_stmt FROM @case_number_ddl;
EXECUTE case_number_stmt;
DEALLOCATE PREPARE case_number_stmt;

UPDATE diary_entries AS entry
JOIN lawyers AS lawyer ON lawyer.id = entry.lawyer_id
JOIN (
    SELECT 'Aarav Mehta' AS client_name, 'Mehta property dispute' AS case_title, 'CS 104/2026' AS case_number
    UNION ALL SELECT 'Nisha Kapoor', 'Kapoor tenancy petition', 'RC 58/2026'
    UNION ALL SELECT 'Devika Sen', 'Sen succession petition', 'SCP 31/2026'
    UNION ALL SELECT 'Kabir Shah', 'Shah contract appeal', 'FA 86/2026'
    UNION ALL SELECT 'Priya Verma', 'Verma interim application', 'CS 143/2026'
    UNION ALL SELECT 'Rohan Das', 'Das v. State', 'BA 219/2026'
    UNION ALL SELECT 'Ishaan Roy', 'Roy commercial injunction', 'COM 72/2026'
    UNION ALL SELECT 'Maya Iyer', 'Iyer settlement conference', 'CS 132/2026'
) AS sample ON sample.client_name = entry.client_name AND sample.case_title = entry.case_title
SET entry.case_number = sample.case_number
WHERE lawyer.name LIKE 'Demo % Adv. Mira Rao' AND entry.case_number = '';
