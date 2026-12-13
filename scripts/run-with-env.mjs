import { spawn } from "node:child_process";
import { join } from "node:path";
import { databaseUrl, projectEnvironment, projectRoot } from "./project-env.mjs";

const [profile, tool, ...args] = process.argv.slice(2);
try {
  const env = projectEnvironment(profile);
  const binaries = { next: "node_modules/next/dist/bin/next", prisma: "node_modules/prisma/build/index.js" };
  const entry = tool === "script" ? join("scripts", args.shift() ?? "") : binaries[tool];
  if (!entry) throw new Error("Expected next, prisma, or script.");
  if (tool === "prisma" && args[0] === "migrate" && env.DATABASE_URL_UNPOOLED) {
    if (!databaseUrl(env.DATABASE_URL_UNPOOLED)) throw new Error("DATABASE_URL_UNPOOLED is not a valid PostgreSQL URL.");
    env.DATABASE_URL = env.DATABASE_URL_UNPOOLED;
  }
  if (tool === "next" && ["dev", "start"].includes(args[0])) {
    if (!databaseUrl(env.DATABASE_URL)) throw new Error("Configure DATABASE_URL before starting the application.");
    if (Buffer.byteLength(env.JWT_SECRET ?? "") < 32) throw new Error("Configure JWT_SECRET with at least 32 bytes before starting the application.");
  }
  const child = spawn(process.execPath, [join(projectRoot, entry), ...args], { cwd: projectRoot, env, stdio: "inherit", windowsHide: true });
  child.on("error", () => { console.error("Could not start the project command."); process.exitCode = 1; });
  child.on("exit", (code) => { process.exitCode = code ?? 1; });
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => child.kill(signal));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
