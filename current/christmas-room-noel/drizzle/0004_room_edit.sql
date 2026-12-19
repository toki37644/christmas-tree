ALTER TABLE rooms ADD COLUMN edit_version TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE cards ADD COLUMN flipped INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE gifts ADD COLUMN flipped INTEGER NOT NULL DEFAULT 0;
