// `message` is what Solana Pay wallets show when a transaction request fails.
export function jsonError(message: string, status = 400, code?: string) {
  return Response.json(
    { error: message, message, ...(code ? { code } : {}) },
    { status, headers: { "access-control-allow-origin": "*" } },
  );
}
