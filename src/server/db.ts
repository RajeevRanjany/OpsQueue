import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { SCHEMA_SQL } from "./schema";
import { seedDatabase } from "./seed";

export type Db = Database.Database;

const DEFAULT_DATABASE_PATH = "data/quickops.db";

const connectionHolder = globalThis as typeof globalThis & { quickopsDb?: Db };

export function resolveDatabasePath(): string {
  return process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH;
}

export function openDatabase(filePath: string): Db {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const db = new Database(filePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA_SQL);
  seedDatabase(db);
  return db;
}

export function getDb(): Db {
  connectionHolder.quickopsDb ??= openDatabase(resolveDatabasePath());
  return connectionHolder.quickopsDb;
}

export function closeDb(): void {
  connectionHolder.quickopsDb?.close();
  connectionHolder.quickopsDb = undefined;
}
