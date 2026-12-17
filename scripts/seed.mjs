// Resets the database to the sample data, after asking. Use --yes to skip the question.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const shell = process.platform === "win32";

if (!process.argv.includes("--yes")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    "This replaces every ticket, note and change with the sample data. Continue? (y/N) ",
  );
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) {
    console.log("Nothing changed.");
    process.exit(0);
  }
}

const result = spawnSync("uv", ["run", "python", "-m", "backend.seed"], { cwd: root, stdio: "inherit", shell });
process.exit(result.status ?? 1);
