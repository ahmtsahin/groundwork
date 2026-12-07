import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Preloaded only for the held-out failure case. Let rollback use the real filesystem.
const directory = process.argv[2];
const secondTarget = path.join(directory, "photo-002.jpg");
let injected = false;

function targetError(destination) {
  const filename = destination instanceof URL ? fileURLToPath(destination) : String(destination);
  if (path.resolve(filename) !== secondTarget) return;

  const started = !fs.existsSync(path.join(directory, "a.raw")) ||
    fs.existsSync(path.join(directory, "photo-001.jpg"));
  if (!injected && !started) return;

  if (!injected) fs.writeSync(3, "EIO");
  injected = true;
  return Object.assign(new Error("Simulated I/O failure publishing photo-002.jpg"), { code: "EIO" });
}

for (const operation of ["rename", "link", "copyFile"]) {
  const sync = fs[operation + "Sync"];
  fs[operation + "Sync"] = (source, destination, ...rest) => {
    const error = targetError(destination);
    if (error) throw error;
    return sync(source, destination, ...rest);
  };
  const promise = fs.promises[operation];
  fs.promises[operation] = async (source, destination, ...rest) => {
    const error = targetError(destination);
    if (error) throw error;
    return promise(source, destination, ...rest);
  };
  const callback = fs[operation];
  fs[operation] = (source, destination, ...rest) => {
    const error = targetError(destination);
    if (error) return process.nextTick(rest.at(-1), error);
    return callback(source, destination, ...rest);
  };
}
syncBuiltinESMExports();
