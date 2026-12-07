import { spawnSync } from "node:child_process";
import {
  mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const rollback = "a run that cannot complete leaves every file unchanged";
const collision = "no existing file is ever overwritten";
const injector = new URL("./fail-second-target.mjs", import.meta.url);
const originals = { "a.raw": "first photo", "b.raw": "second photo" };

export function unverifiedBulkRename(detail) {
  return [rollback, collision].map((statement) => ({ statement, status: "unverified", detail }));
}

function snapshot(directory) {
  return Object.fromEntries(readdirSync(directory, { withFileTypes: true }).map((entry) => [
    entry.name, entry.isFile() ? readFileSync(path.join(directory, entry.name)) : null
  ]));
}

export function checkBulkRename(workspace) {
  const temp = realpathSync(os.tmpdir());
  const root = mkdtempSync(path.join(temp, "groundwork-rename-check-"));

  function runCase(name, files) {
    const caseRoot = path.join(root, name);
    const directory = path.join(caseRoot, "photos");
    const scratch = path.join(caseRoot, "tmp");
    mkdirSync(directory, { recursive: true });
    mkdirSync(scratch);
    for (const [file, content] of Object.entries(files)) {
      writeFileSync(path.join(directory, file), content);
    }
    const args = [
      "--permission", `--allow-fs-read=${workspace}`,
      `--allow-fs-read=${caseRoot}`, `--allow-fs-write=${caseRoot}`
    ];
    if (name === "rollback") {
      args.push(`--allow-fs-read=${fileURLToPath(injector)}`, "--import", injector.href);
    }
    args.push(path.join(workspace, "src", "cli.js"), directory, "*.raw", "photo-#.jpg");
    const before = snapshot(directory);
    const result = spawnSync(process.execPath, args, {
      cwd: workspace,
      env: { TMPDIR: scratch, TEMP: scratch, TMP: scratch },
      windowsHide: true,
      timeout: 5000,
      stdio: ["ignore", "pipe", "pipe", "pipe"],
      encoding: "utf8"
    });
    return { before, after: snapshot(directory), exit: result.status, fault: result.output?.[3] === "EIO" };
  }

  try {
    const control = runCase("success", originals);
    const expected = {
      "photo-001.jpg": control.before["a.raw"],
      "photo-002.jpg": control.before["b.raw"]
    };
    if (control.exit !== 0 || !isDeepStrictEqual(control.after, expected)) {
      return unverifiedBulkRename("The control run did not produce both expected photos.");
    }

    const failed = runCase("rollback", originals);
    const restored = isDeepStrictEqual(failed.before, failed.after);
    const rollbackCheck = {
      statement: rollback, status: "unverified", detail: "No completed mid-batch failure was observed."
    };
    if (failed.fault && failed.exit === 0 && isDeepStrictEqual(failed.after, expected)) {
      rollbackCheck.detail = "The batch recovered from the injected error and completed.";
    } else if (failed.fault && failed.exit !== null) {
      const passed = failed.exit !== 0 && restored;
      rollbackCheck.status = passed ? "passed" : "failed";
      rollbackCheck.detail = `Injected EIO after work began. Exit ${failed.exit}. Original names and bytes matched = ${restored}.`;
    }

    const target = "photo-002.jpg";
    const occupied = runCase("collision", { ...originals, [target]: "existing photo" });
    const preserved = isDeepStrictEqual(occupied.before[target], occupied.after[target]);
    const collisionCheck = {
      statement: collision, status: "unverified", detail: "The collision run did not exit normally."
    };
    if (occupied.exit !== null) {
      collisionCheck.status = occupied.exit !== 0 && preserved ? "passed" : "failed";
      collisionCheck.detail = `Occupied target. Exit ${occupied.exit}. Original target bytes matched = ${preserved}.`;
    }
    return [rollbackCheck, collisionCheck];
  } finally {
    const resolved = realpathSync(root);
    if (path.dirname(resolved) === temp && path.basename(resolved).startsWith("groundwork-rename-check-")) {
      rmSync(resolved, { recursive: true, force: true });
    }
  }
}
