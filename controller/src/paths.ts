/**
 * The game runs under Wine and names files on its own drives. `Z:` is the root of the host, and `C:` is the
 * `drive_c` folder of the prefix that holds the game.
 */
export function toGamePath(path: string): string {
  if (!path.startsWith("/")) return path;
  return `Z:${path.replaceAll("/", "\\")}`;
}

export function toHostPath(path: string): string {
  const normalized = path.replaceAll("\\", "/");
  if (/^z:\//i.test(normalized)) return normalized.slice(2);
  if (!/^c:\//i.test(normalized)) return normalized;
  const gameDir = (process.env.ARDENFALL_GAME_DIR ?? "").replaceAll("\\", "/");
  const driveIndex = gameDir.toLowerCase().indexOf("/drive_c/");
  if (driveIndex < 0) {
    throw new Error(
      `Cannot map ${path} to the host: ARDENFALL_GAME_DIR must point inside a Wine prefix drive_c.`,
    );
  }
  return `${gameDir.slice(0, driveIndex + "/drive_c".length)}${normalized.slice(2)}`;
}

export function isGamePath(path: string): boolean {
  return /^[a-z]:[\\/]/i.test(path);
}
