// Builds ABRE here and writes a small, ready-to-run copy into azure-deploy/.
// Azure only deploys that folder (see .deployment), so it never copies the
// 300 MB repository or runs the front-end build on the small web app machine.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "azure-deploy");

execSync("npm run build", { cwd: root, stdio: "inherit" });

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(root, "dist"), path.join(out, "dist"), { recursive: true });

// Keep only the packages the server bundle actually imports.
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const bundle = fs.readFileSync(path.join(root, "dist", "production.mjs"), "utf8");
const specifiers = new Set();
for (const m of bundle.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["']([^"'.\/][^"']*)["']/g)) {
  const s = m[1];
  if (s.startsWith("node:")) continue;
  specifiers.add(s.startsWith("@") ? s.split("/").slice(0, 2).join("/") : s.split("/")[0]);
}
const allDeps = { ...pkg.devDependencies, ...pkg.dependencies };
const dependencies = {};
for (const name of [...specifiers].sort()) {
  if (allDeps[name]) dependencies[name] = allDeps[name];
}

fs.writeFileSync(
  path.join(out, "package.json"),
  JSON.stringify(
    {
      name: "abre-azure",
      private: true,
      type: "module",
      engines: { node: ">=20" },
      scripts: { start: "NODE_ENV=production node dist/production.mjs" },
      dependencies,
    },
    null,
    2,
  ) + "\n",
);
console.log(`azure-deploy ready with ${Object.keys(dependencies).length} packages:`, Object.keys(dependencies).join(", "));
