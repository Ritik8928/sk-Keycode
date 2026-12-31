-- SK KeyCode Safe Incremental Migration 002
-- Adds GLOBAL / LOCAL_STUDENTS announcement audiences, WEBSITE_RECOMMENDATION notification type,
-- and non-destructive is_active toggle on notifications while preserving all existing records.

ALTER TABLE notifications
  MODIFY COLUMN audience ENUM('USER', 'ALL_STUDENTS', 'GLOBAL', 'LOCAL_STUDENTS') NOT NULL DEFAULT 'USER',
  MODIFY COLUMN type ENUM('APPLICATION_STATUS', 'ASSIGNMENT_PUBLISHED', 'ANNOUNCEMENT', 'WEBSITE_RECOMMENDATION') NOT NULL;

SET @has_is_active := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications' AND COLUMN_NAME = 'is_active'
);
SET @sql_add_col := IF(
  @has_is_active = 0,
  'ALTER TABLE notifications ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER priority',
  'SELECT 1'
);
PREPARE stmt_col FROM @sql_add_col;
EXECUTE stmt_col;
DEALLOCATE PREPARE stmt_col;

SET @has_active_idx := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications' AND INDEX_NAME = 'idx_notif_active_aud_type'
);
SET @sql_add_idx := IF(
  @has_active_idx = 0,
  'CREATE INDEX idx_notif_active_aud_type ON notifications (is_active, audience, type, created_at)',
  'SELECT 1'
);
PREPARE stmt_idx FROM @sql_add_idx;
EXECUTE stmt_idx;
DEALLOCATE PREPARE stmt_idx;
