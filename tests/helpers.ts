import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb } from "@/server/db";

export interface TempDatabase {
  filePath: string;
  remove: () => void;
}

export function useTempDatabase(): TempDatabase {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "quickops-test-"));
  const filePath = path.join(directory, "test.db");
  closeDb();
  process.env.DATABASE_PATH = filePath;
  return {
    filePath,
    remove: () => {
      closeDb();
      delete process.env.DATABASE_PATH;
      fs.rmSync(directory, { recursive: true, force: true });
    },
  };
}
