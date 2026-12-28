import {
  spawnSync,
  type SpawnSyncOptions,
  type SpawnSyncOptionsWithStringEncoding,
  type SpawnSyncReturns,
} from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

const UNSAFE_CMD_CHARS_REGEX = /[\r\n&|<>^%!"]/;
const NEEDS_CMD_QUOTE_REGEX = /[\s;,=()[\]]/;
const NODE_SHIM_TARGET_REGEX = /"(?:%~dp0|%dp0%)\\([^"]+\.(?:js|cjs|mjs))"/i;
const JS_EXT_REGEX = /\.(?:js|cjs|mjs)$/i;
const BATCH_EXT_REGEX = /\.(?:cmd|bat)$/i;

export function containsUnsafeCmdChars(value: string): boolean {
  return UNSAFE_CMD_CHARS_REGEX.test(value);
}

function isExecutableFile(filePath: string): boolean {
  try {
    return existsSync(filePath) && statSync(filePath).isFile();
  } catch {
    return false;
  }
}

export function resolveExecutableOnPath(
  command: string,
  envPath: string = process.env.PATH ?? "",
  pathext: string = process.env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD",
  platform: NodeJS.Platform = process.platform,
): string | null {
  if (!command.trim()) return null;

  const isWin = platform === "win32";
  const hasExplicitExt = path.extname(command) !== "";
  const pathextList = pathext
    .split(";")
    .map((ext) => ext.trim())
    .filter((ext) => ext.length > 0 && ext.toLowerCase() !== ".ps1");
  const extensions = isWin
    ? hasExplicitExt
      ? ["", ...pathextList]
      : pathextList
    : [""];

  const hasSeparator = command.includes("/") || command.includes("\\");
  if (hasSeparator || path.isAbsolute(command)) {
    for (const ext of extensions) {
      const candidate = `${command}${ext}`;
      if (isExecutableFile(candidate)) return path.resolve(candidate);
    }
    return null;
  }

  const delimiter = isWin ? ";" : ":";
  const dirs = envPath
    .split(delimiter)
    .map((dir) => dir.trim().replace(/^"|"$/g, ""))
    .filter((dir) => dir.length > 0);

  for (const dir of dirs) {
    for (const ext of extensions) {
      const candidate = path.join(dir, `${command}${ext}`);
      if (isExecutableFile(candidate)) return candidate;
    }
  }

  return null;
}

export function resolveNpmCliPath(
  execPath: string = process.execPath,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const npmExecPath = env.npm_execpath;
  if (
    npmExecPath &&
    JS_EXT_REGEX.test(npmExecPath) &&
    path.basename(npmExecPath).toLowerCase() === "npm-cli.js" &&
    isExecutableFile(npmExecPath)
  ) {
    return npmExecPath;
  }

  const adjacentNpmCli = path.join(path.dirname(execPath), "node_modules", "npm", "bin", "npm-cli.js");
  if (isExecutableFile(adjacentNpmCli)) {
    return adjacentNpmCli;
  }

  const npmCmd = resolveExecutableOnPath("npm", env.PATH ?? "", env.PATHEXT, "win32");
  if (npmCmd) {
    const siblingNpmCli = path.join(path.dirname(npmCmd), "node_modules", "npm", "bin", "npm-cli.js");
    if (isExecutableFile(siblingNpmCli)) {
      return siblingNpmCli;
    }
  }

  return null;
}

export function resolveNodeShimScript(cmdPath: string): string | null {
  if (!BATCH_EXT_REGEX.test(cmdPath) || !isExecutableFile(cmdPath)) {
    return null;
  }

  let content: string;
  try {
    content = readFileSync(cmdPath, "utf8");
  } catch {
    return null;
  }

  const match = NODE_SHIM_TARGET_REGEX.exec(content);
  if (!match?.[1]) return null;

  const shimDir = path.resolve(path.dirname(cmdPath));
  const normalizedTarget = match[1].replace(/\\/g, path.sep);
  const resolvedScript = path.resolve(shimDir, normalizedTarget);
  const allowedRoot =
    path.basename(shimDir).toLowerCase() === ".bin" ? path.resolve(shimDir, "..") : shimDir;

  if (!isExecutableFile(resolvedScript)) return null;

  try {
    const allowedRootReal = realpathSync(allowedRoot);
    const resolvedReal = realpathSync(resolvedScript);
    const rootPrefix = allowedRootReal.endsWith(path.sep) ? allowedRootReal : `${allowedRootReal}${path.sep}`;
    const inRoot =
      process.platform === "win32"
        ? resolvedReal.toLowerCase().startsWith(rootPrefix.toLowerCase())
        : resolvedReal.startsWith(rootPrefix);
    if (!inRoot) return null;
    return resolvedScript;
  } catch {
    return null;
  }
}

export function quoteCmdArg(arg: string): string {
  if (arg === "") return '""';
  if (!NEEDS_CMD_QUOTE_REGEX.test(arg)) return arg;
  const escaped = arg.replace(/(\\*)$/, "$1$1");
  return `"${escaped}"`;
}

function makeErrorResult<T extends string | Buffer>(
  message: string,
  code: string,
  encoding?: BufferEncoding,
): SpawnSyncReturns<T> {
  const err = new Error(message) as NodeJS.ErrnoException;
  err.code = code;
  const empty = (encoding ? "" : Buffer.alloc(0)) as T;
  return {
    pid: 0,
    output: [null, empty, empty],
    stdout: empty,
    stderr: empty,
    status: null,
    signal: null,
    error: err,
  };
}

export function spawnCrossPlatform(
  command: string,
  args: readonly string[],
  options: SpawnSyncOptionsWithStringEncoding,
): SpawnSyncReturns<string>;
export function spawnCrossPlatform(
  command: string,
  args?: readonly string[],
  options?: SpawnSyncOptions,
): SpawnSyncReturns<string | Buffer>;
export function spawnCrossPlatform(
  command: string,
  args: readonly string[] = [],
  options: SpawnSyncOptions = {},
): SpawnSyncReturns<string | Buffer> {
  const safeOptions: SpawnSyncOptions = { ...options, shell: false };
  const stringEncoding =
    typeof options.encoding === "string" && options.encoding !== "buffer"
      ? options.encoding
      : undefined;

  if (process.platform !== "win32") {
    return spawnSync(command, [...args], safeOptions);
  }

  if (command.toLowerCase() === "npm" || command.toLowerCase() === "npm.cmd") {
    const npmCli = resolveNpmCliPath();
    if (npmCli) {
      return spawnSync(process.execPath, [npmCli, ...args], safeOptions);
    }
  }

  const resolved = resolveExecutableOnPath(command);
  if (!resolved) {
    return spawnSync(command, [...args], safeOptions);
  }

  if (!BATCH_EXT_REGEX.test(resolved)) {
    return spawnSync(resolved, [...args], safeOptions);
  }

  const nodeScript = resolveNodeShimScript(resolved);
  if (nodeScript) {
    return spawnSync(process.execPath, [nodeScript, ...args], safeOptions);
  }

  if (containsUnsafeCmdChars(resolved)) {
    return makeErrorResult(
      `Refusing to execute batch shim with unsafe characters in path: ${resolved}`,
      "EINVAL",
      stringEncoding,
    );
  }

  for (const arg of args) {
    if (containsUnsafeCmdChars(arg)) {
      return makeErrorResult(
        "Refusing to pass unsafe cmd.exe metacharacters to batch shim",
        "EINVAL",
        stringEncoding,
      );
    }
  }

  const comspec = process.env.ComSpec || "cmd.exe";
  const commandLine = [`"${resolved}"`, ...args.map(quoteCmdArg)].join(" ");
  return spawnSync(comspec, ["/d", "/s", "/c", `"${commandLine}"`], {
    ...safeOptions,
    windowsVerbatimArguments: true,
  });
}
