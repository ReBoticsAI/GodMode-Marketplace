import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { collectPluginIntakeErrors } from "../scripts/verify-plugin-intake.mjs";

function makePlugin(manifest, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gm-plugin-intake-"));
  fs.writeFileSync(
    path.join(root, "godmode.plugin.json"),
    JSON.stringify(manifest, null, 2)
  );
  for (const [rel, body] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body);
  }
  return root;
}

test("accepts a bridge plugin with declared capabilities", () => {
  const root = makePlugin({
    id: "sample",
    version: "1.0.0",
    name: "Sample",
    kernelApiVersion: 1,
    bridge: { entry: "dist/bridge/index.js" },
    capabilities: { tools: { names: ["sample_tool"] } },
  });
  const result = collectPluginIntakeErrors(root);
  assert.deepEqual(result.errors, []);
});

test("requires capabilities for bridge plugins", () => {
  const root = makePlugin({
    id: "sample",
    version: "1.0.0",
    name: "Sample",
    bridge: { entry: "dist/bridge/index.js" },
  });
  const result = collectPluginIntakeErrors(root);
  assert.ok(result.errors.some((e) => /must declare capabilities/.test(e)));
});

test("requires ObjectTypes in capabilities.records.names", () => {
  const root = makePlugin({
    id: "sample",
    version: "1.0.0",
    name: "Sample",
    objectTypes: [{ name: "SampleThing" }],
    capabilities: { records: { names: [] } },
  });
  const result = collectPluginIntakeErrors(root);
  assert.ok(
    result.errors.some((e) => /SampleThing must be declared/.test(e))
  );
});

test("rejects core UI aliases and bundled React in web bundles", () => {
  const root = makePlugin(
    {
      id: "sample",
      version: "1.0.0",
      name: "Sample",
      kernelApiVersion: 1,
      web: { entry: "dist/web/index.js" },
      capabilities: { tools: { names: ["sample_tool"] } },
    },
    {
      "dist/web/index.js":
        'import { Surface } from "@/components/ui/surface"; const x = react.production;',
    }
  );
  const result = collectPluginIntakeErrors(root);
  assert.ok(result.errors.some((e) => /@\/components\/ui/.test(e)));
  assert.ok(result.errors.some((e) => /bundle React/.test(e)));
});

test("requires @godmode/web-host in web bundles and warns on legacy markup", () => {
  const root = makePlugin(
    {
      id: "sample",
      version: "1.0.0",
      name: "Sample",
      kernelApiVersion: 1,
      web: { entry: "dist/web/index.js" },
      capabilities: { tools: { names: ["sample_tool"] } },
    },
    {
      "dist/web/index.js":
        'const row = "rounded-md border border-border"; export { row };',
    }
  );
  const result = collectPluginIntakeErrors(root);
  assert.ok(result.errors.some((e) => /must import @godmode\/web-host/.test(e)));
  assert.ok(result.warnings.some((e) => /legacy row\/card styling/.test(e)));
});

test("fails when the declared web entry is missing", () => {
  const root = makePlugin({
    id: "sample",
    version: "1.0.0",
    name: "Sample",
    web: { entry: "dist/web/index.js" },
    capabilities: { tools: { names: ["sample_tool"] } },
  });
  const result = collectPluginIntakeErrors(root);
  assert.ok(result.errors.some((e) => /web entry not found/.test(e)));
});
