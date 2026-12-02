/**
 * Error text for the command-line tools. Database errors arrive wrapped ("Failed query: …"),
 * with the real reason (timeout, missing table, bad password) in `cause`, so print the whole chain.
 */
export function errorText(e: unknown): string {
  const parts: string[] = [];
  let cur: unknown = e;
  for (let i = 0; cur && i < 5; i++) {
    if (cur instanceof Error) {
      const code = (cur as { code?: unknown }).code;
      parts.push(code ? `${cur.message} (${String(code)})` : cur.message);
      cur = cur.cause;
    } else {
      parts.push(String(cur));
      break;
    }
  }
  return parts.join('\n  caused by: ');
}
