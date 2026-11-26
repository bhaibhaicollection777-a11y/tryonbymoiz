import { spawn } from "node:child_process";
import { createRequire } from "node:module";

// Accept both Next.js flags and the host/port flags used by preview runners.
const args = process.argv.slice(2).filter((value) => value !== "--strictPort");
const nextArgs = args.map((value) =>
  value === "--host" ? "--hostname" : value,
);
const require = createRequire(import.meta.url);
const child = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "dev", ...nextArgs],
  { stdio: "inherit" },
);
process.on("SIGTERM", () => child.kill("SIGTERM"));
process.on("SIGINT", () => child.kill("SIGINT"));
child.on("exit", (code) => process.exit(code ?? 0));
