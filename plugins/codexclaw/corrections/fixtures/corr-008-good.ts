export function dispose(close: () => void) {
  try { close(); } catch { /* Already closed by the host. */ }
}
