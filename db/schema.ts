import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

// One controlled vehicle plus short-lived simulated passenger signals per private sandbox.
export const control = sqliteTable('control', {
  owner: text('owner').primaryKey(),
  revision: integer('revision').notNull(),
  trip: text('trip'),
  updated: integer('updated').notNull(),
})
export const relays = sqliteTable('relays', {
  lease: text('lease').primaryKey(),
  owner: text('owner').notNull(),
  trip: text('trip').notNull(),
  seen: integer('seen').notNull(),
})
