export function jsonError(message: string, status = 400, code?: string) {
  return Response.json({ error: message, ...(code ? { code } : {}) }, { status });
}
