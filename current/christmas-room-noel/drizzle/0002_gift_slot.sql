ALTER TABLE gifts ADD COLUMN slot INTEGER;
--> statement-breakpoint
UPDATE gifts SET slot=(SELECT COUNT(*) FROM gifts AS earlier WHERE earlier.room=gifts.room AND earlier.rowid<gifts.rowid);
--> statement-breakpoint
CREATE UNIQUE INDEX gift_position ON gifts(room,slot);
