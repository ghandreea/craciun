CREATE TABLE `family_memberships` (
	`family_id` text NOT NULL,
	`user_id` text NOT NULL,
	`member_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`joined_at` integer NOT NULL,
	PRIMARY KEY(`family_id`, `user_id`),
	FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `user_profiles`(`user_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `membership_profile` ON `family_memberships` (`family_id`,`member_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `membership_email` ON `family_memberships` (`family_id`,`email`);--> statement-breakpoint
CREATE INDEX `memberships_for_user` ON `family_memberships` (`user_id`);--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`display_name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `family_accounts` ADD `migrated_at` integer;--> statement-breakpoint
ALTER TABLE `families` ADD `name` text DEFAULT 'Familia mea' NOT NULL;