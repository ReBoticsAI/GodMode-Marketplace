/**
 * Plugin intake automation gates for GodMode-Marketplace#923.
 *
 * Checks the built plugin repo after `npm run validate`:
 * - Web bundles must externalize React and @godmode/web-host.
 * - Web bundles must not import core UI aliases like @/components/ui.
 * - Legacy row/card markup warns, but does not fail yet.
 * - ObjectTypes must be declared in capabilities.records.names.
 * - Bridge plugins must declare tools or records capabilities.
 *
 * Exported for unit tests.
 */
import fs from "node:fs";
import path from "node:path";

export const WEB_HOST_IMPORT = "@godmode/web-host";
export const CORE_UI_ALIAS = "@/components/ui";

const LEGACY_ROW = /rounded-md border border-border/;
const LEGACY_CARD = /\bshadow-sm\b/;
const BUNDLED_REACT = /react\.production|__SECRET_INTERNALS/;

function readManifest(pluginRoot) {
  const file = path.join(pluginRoot, "godmode.plugin.json");
  if (!fs.existsSync(file)) {
    return { error: "godmode.plugin.json is required" };
  }
  try {
    return { manifest: JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch (err) {
    return {
      error: `godmode.plugin.json is not valid JSON: ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

function readWebEntry(pluginRoot, entry) {
  const candidates = [
    path.resolve(pluginRoot, entry),
    path.resolve(pluginRoot, entry.replace(/\.js$/, ".mjs")),
    path.resolve(pluginRoot, "dist", "web", "index.js"),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      return { file, text: fs.readFileSync(file, "utf8") };
    }
  }
  return null;
}

/**
 * @param {string} pluginRoot
 * @returns {{ errors: string[]; warnings: string[] }}
 */
export function collectPluginIntakeErrors(pluginRoot) {
  const errors = [];
  const warnings = [];
  const { manifest, error } = readManifest(pluginRoot);
  if (error) return { errors: [error], warnings };

  if (!manifest || typeof manifest !== "object") {
    return { errors: ["godmode.plugin.json must be an object"], warnings };
  }

  if (manifest.web) {
    const entry = typeof manifest.web.entry === "string" ? manifest.web.entry : "";
    if (!entry) {
      errors.push("web.entry is required when web is declared");
    } else {
      const built = readWebEntry(pluginRoot, entry);
      if (!built) {
        errors.push(
          `web entry not found: ${entry} (run the plugin build before intake checks)`
        );
      } else {
        if (built.text.includes(CORE_UI_ALIAS)) {
          errors.push(
            `${path.relative(pluginRoot, built.file)} imports ${CORE_UI_ALIAS}. Use @godmode/web-host exports instead.`
          );
        }
        if (!built.text.includes(WEB_HOST_IMPORT)) {
          errors.push(
            `${path.relative(pluginRoot, built.file)} must import ${WEB_HOST_IMPORT}.`
          );
        }
        if (BUNDLED_REACT.test(built.text)) {
          errors.push(
            `${path.relative(pluginRoot, built.file)} appears to bundle React. Externalize react, react-dom, and react/jsx-runtime.`
          );
        }
        if (LEGACY_ROW.test(built.text) || LEGACY_CARD.test(built.text)) {
          warnings.push(
            `${path.relative(pluginRoot, built.file)} uses legacy row/card styling. Prefer Surface and AI Elements tokens.`
          );
        }
      }
    }
  }

  const capabilities =
    manifest.capabilities && typeof manifest.capabilities === "object"
      ? manifest.capabilities
      : null;
  const recordNames = Array.isArray(capabilities?.records?.names)
    ? capabilities.records.names.map(String)
    : [];
  const toolNames = Array.isArray(capabilities?.tools?.names)
    ? capabilities.tools.names.map(String)
    : [];

  if (Array.isArray(manifest.objectTypes)) {
    for (const def of manifest.objectTypes) {
      const name = def && typeof def === "object" ? String(def.name ?? "") : "";
      if (!name) {
        errors.push("manifest.objectTypes contains a definition without a name");
        continue;
      }
      if (!recordNames.includes(name)) {
        errors.push(
          `ObjectType ${name} must be declared in capabilities.records.names`
        );
      }
    }
  }

  if (manifest.bridge) {
    if (!capabilities) {
      errors.push(
        "bridge plugins must declare capabilities.tools.names or capabilities.records.names"
      );
    } else if (toolNames.length === 0 && recordNames.length === 0) {
      errors.push(
        "bridge plugins must declare at least one tools.names or records.names entry"
      );
    }
  }

  return { errors, warnings };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const pluginRoot = path.resolve(process.argv[2] ?? ".");
  const { errors, warnings } = collectPluginIntakeErrors(pluginRoot);
  for (const warning of warnings) console.warn(`warning: ${warning}`);
  if (errors.length) {
    for (const message of errors) console.error(`error: ${message}`);
    process.exit(1);
  }
  console.log("plugin intake automation checks: ok");
}
