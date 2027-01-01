CREATE TABLE `control` (
	`owner` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`trip` text,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `relays` (
	`lease` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`trip` text NOT NULL,
	`seen` integer NOT NULL
);
