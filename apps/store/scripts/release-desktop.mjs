#!/usr/bin/env node
/**
 * Saca una versión nueva del programa de escritorio (Tauri).
 *
 *   yarn desktop:release 0.2.0 "Soporte para la impresora X"
 *
 * Sube la versión en tauri.conf.json y Cargo.toml, compila el instalador
 * firmado apuntando a la tienda publicada, lo copia a `public/descargas/` y
 * reescribe `public/updates/latest.json` con la firma nueva. Después solo
 * queda hacer commit y push: Vercel publica la descarga y el actualizador.
 *
 * La llave se lee de `~/.tauri/` salvo que ya vengan
 * TAURI_SIGNING_PRIVATE_KEY y TAURI_SIGNING_PRIVATE_KEY_PASSWORD en el entorno.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_APP_URL = "https://nicore-stores.vercel.app";
const INSTALLER_NAME = "nicore-pos-setup.exe";
const PLATFORM_KEY = "windows-x86_64";
const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;

const STORE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const TAURI_DIR = join(STORE_DIR, "src-tauri");
const TAURI_CONFIG_PATH = join(TAURI_DIR, "tauri.conf.json");
const CARGO_TOML_PATH = join(TAURI_DIR, "Cargo.toml");
const BUNDLE_DIR = join(TAURI_DIR, "target", "release", "bundle", "nsis");
const DOWNLOADS_DIR = join(STORE_DIR, "public", "descargas");
const MANIFEST_PATH = join(STORE_DIR, "public", "updates", "latest.json");
const KEY_DIR = join(homedir(), ".tauri");

const fail = (message) => {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
};

const compareVersions = (left, right) => {
  const leftParts = left.split(".").map(Number);
  const rightParts = right.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (leftParts[i] !== rightParts[i]) return leftParts[i] - rightParts[i];
  }
  return 0;
};

/** Reemplaza solo la versión para no reformatear el resto del archivo. */
const replaceVersion = (path, pattern, nextVersion) => {
  const content = readFileSync(path, "utf8");
  if (!pattern.test(content)) fail(`No encontré la versión en ${path}.`);
  writeFileSync(path, content.replace(pattern, (_, prefix) => `${prefix}${nextVersion}"`));
};

const readSigningKey = () => {
  const privateKey =
    process.env.TAURI_SIGNING_PRIVATE_KEY ??
    readOptionalFile(join(KEY_DIR, "nicore-updater.key"));
  const password =
    process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD ??
    readOptionalFile(join(KEY_DIR, "nicore-updater.password.txt"));
  if (!privateKey || password === null) {
    fail(
      `Falta la llave de firma. Ponela en ${KEY_DIR} (nicore-updater.key y ` +
        "nicore-updater.password.txt) o en TAURI_SIGNING_PRIVATE_KEY / " +
        "TAURI_SIGNING_PRIVATE_KEY_PASSWORD.",
    );
  }
  return { privateKey: privateKey.trim(), password: password.trim() };
};

const readOptionalFile = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);

const buildInstaller = (appUrl, signingKey) => {
  const cargoBin = join(homedir(), ".cargo", "bin");
  const result = spawnSync("yarn", ["tauri", "build"], {
    cwd: STORE_DIR,
    stdio: "inherit",
    shell: true,
    env: {
      ...process.env,
      PATH: `${cargoBin}${delimiter}${process.env.PATH ?? ""}`,
      NICORE_APP_URL: appUrl,
      TAURI_SIGNING_PRIVATE_KEY: signingKey.privateKey,
      TAURI_SIGNING_PRIVATE_KEY_PASSWORD: signingKey.password,
    },
  });
  if (result.status !== 0) fail("La compilación falló; mirá el error de arriba.");
};

const main = () => {
  const [nextVersion, notes = `Versión ${process.argv[2]}.`] = process.argv.slice(2);
  const appUrl = (process.env.NICORE_APP_URL ?? DEFAULT_APP_URL).replace(/\/+$/, "");

  if (!nextVersion || !SEMVER_PATTERN.test(nextVersion)) {
    fail('Uso: yarn desktop:release <versión> ["notas"]   (ej. 0.2.0)');
  }

  const currentVersion = JSON.parse(readFileSync(TAURI_CONFIG_PATH, "utf8")).version;
  // El actualizador solo instala versiones mayores: repetir o bajar la versión
  // dejaría a las tiendas instaladas sin recibirla.
  if (compareVersions(nextVersion, currentVersion) <= 0) {
    fail(`La versión nueva (${nextVersion}) tiene que ser mayor que la actual (${currentVersion}).`);
  }

  const signingKey = readSigningKey();

  console.log(`\n→ Nicore POS ${currentVersion} → ${nextVersion}, apuntando a ${appUrl}\n`);
  replaceVersion(TAURI_CONFIG_PATH, /("version":\s*")[^"]+"/, nextVersion);
  replaceVersion(CARGO_TOML_PATH, /^(version\s*=\s*")[^"]+"/m, nextVersion);

  buildInstaller(appUrl, signingKey);

  const builtInstaller = join(BUNDLE_DIR, `Nicore POS_${nextVersion}_x64-setup.exe`);
  const signaturePath = `${builtInstaller}.sig`;
  if (!existsSync(builtInstaller) || !existsSync(signaturePath)) {
    fail(`No encontré el instalador o su firma en ${BUNDLE_DIR}.`);
  }

  mkdirSync(DOWNLOADS_DIR, { recursive: true });
  copyFileSync(builtInstaller, join(DOWNLOADS_DIR, INSTALLER_NAME));

  const manifest = {
    version: nextVersion,
    notes,
    pub_date: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    platforms: {
      [PLATFORM_KEY]: {
        signature: readFileSync(signaturePath, "utf8").trim(),
        url: `${appUrl}/descargas/${INSTALLER_NAME}`,
      },
    },
  };
  mkdirSync(dirname(MANIFEST_PATH), { recursive: true });
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(`
✔ Nicore POS ${nextVersion} listo.
  - public/descargas/${INSTALLER_NAME}
  - public/updates/latest.json

Falta: commit y push a main. Cuando Vercel publique, las computadoras
instaladas la descargan solas y la instalan al cerrar el programa.
`);
};

main();
