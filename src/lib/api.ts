export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

/** Calls our server. The custom header is the cross-site request protection the server checks for. */
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'focus-tracker' }, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch { throw new ApiError(0, 'Could not reach the server. Check your connection.') }
  const text = await res.text()
  let data: any = null
  try { data = text ? JSON.parse(text) : null } catch { /* not JSON (for example an HTML page) */ }
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `The server is not available (${res.status}).`)
  if (data === null) throw new ApiError(res.status, 'The server is not available.')
  return data as T
}
