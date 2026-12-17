// Starts the backend and the frontend together. Fetches whatever is missing first.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const backendPort = process.env.SUPPORT_BACKEND_PORT ?? "8780";
const frontendPort = process.env.SUPPORT_FRONTEND_PORT ?? "5180";
const shell = process.platform === "win32";

function run(command, args, label) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell });
  if (result.error || result.status !== 0) {
    console.error(`\nCould not ${label}. Check that ${command} is installed (see README.md).`);
    process.exit(1);
  }
}

if (!existsSync(join(root, "node_modules"))) {
  console.log("Installing the frontend packages (first run only)...");
  run("npm", ["install"], "install the frontend packages");
}
console.log("Checking the backend packages...");
run("uv", ["sync", "--quiet"], "install the backend packages");

const children = [
  spawn(
    "uv",
    ["run", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", backendPort, "--reload", "--reload-dir", "backend"],
    { cwd: root, stdio: "inherit", shell },
  ),
  spawn("npm", ["run", "dev", "-w", "frontend"], {
    cwd: root,
    stdio: "inherit",
    shell,
    env: { ...process.env, SUPPORT_FRONTEND_PORT: frontendPort, SUPPORT_BACKEND_PORT: backendPort },
  }),
];

console.log(`\nAccountable Support is starting. Open http://localhost:${frontendPort}\n`);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
    else child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 300);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
for (const child of children) {
  child.on("exit", (code) => {
    if (!stopping) {
      console.error("A part of the app stopped, so everything is stopping.");
      stop(code ?? 1);
    }
  });
}
