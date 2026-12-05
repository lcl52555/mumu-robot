const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { execFileSync } = require("node:child_process");

const root = resolve(__dirname, "..");
const tmp = mkdtempSync(join(tmpdir(), "mumu-integration-"));
const trace = join(tmp, "ui.trace");
const executable = join(tmp, process.platform === "win32" ? "replay.exe" : "replay");
try {
  execFileSync(process.execPath, ["web/smoke-test.cjs"], {
    cwd: root, env: { ...process.env, MUMU_TRACE_FILE: trace }, stdio: "inherit",
  });
  execFileSync(process.env.CXX || "g++", [
    "-std=c++17", "-Wall", "-Wextra", "-Werror", "-pedantic",
    "tests/safety_replay.cpp", "-o", executable,
  ], { cwd: root, stdio: "inherit" });
  execFileSync(executable, { input: readFileSync(trace), stdio: ["pipe", "inherit", "inherit"] });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
