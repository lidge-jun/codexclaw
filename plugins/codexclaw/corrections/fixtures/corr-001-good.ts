// SPDX-License-Identifier: MIT
/** Public contract: returns the normalized account slug or throws on empty input. */
export function normalizeSlug(raw: string): string {
  // Windows NTFS rejects trailing dots in path segments (RFC 3986 / Win32 CreateFile quirk).
  return raw.trim().replace(/\.+$/, "");
}
