import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

// Family data is versioned as one bounded document. Compare-and-swap updates
// make gift reservations and the one-time Santa draw atomic across browsers.
export const families = sqliteTable('families', {
  id:text('id').primaryKey(), ownerUserId:text('owner_user_id').notNull(),
  stateJson:text('state_json').notNull(), revision:integer('revision').notNull().default(1),
  createdAt:integer('created_at').notNull(),
});
export const accounts = sqliteTable('family_accounts', {
  userId:text('user_id').primaryKey(), familyId:text('family_id').notNull().references(()=>families.id),
  memberId:text('member_id').notNull(), email:text('email').notNull(), role:text('role').notNull(),
  joinedAt:integer('joined_at').notNull(),
},t=>[uniqueIndex('family_member_account').on(t.familyId,t.memberId),uniqueIndex('family_email_account').on(t.familyId,t.email)]);
export const invitations = sqliteTable('invitations', {
  id:text('id').primaryKey(), familyId:text('family_id').notNull().references(()=>families.id),
  email:text('email').notNull(), memberId:text('member_id').notNull(), tokenHash:text('token_hash').notNull(),
  createdBy:text('created_by').notNull(), createdAt:integer('created_at').notNull(), expiresAt:integer('expires_at').notNull(),
  status:text('status').notNull(), delivery:text('delivery').notNull(), providerId:text('provider_id'), acceptedBy:text('accepted_by'),
},t=>[index('family_invitation_list').on(t.familyId,t.createdAt)]);
export const limits = sqliteTable('request_limits', {
  key:text('key').primaryKey(), count:integer('count').notNull(), expiresAt:integer('expires_at').notNull(),
});
