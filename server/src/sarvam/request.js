export class SarvamError extends Error {
  constructor(path, status, code) {
    super(`Sarvam ${path} failed: ${status} ${code}`);
    this.status = status; // HTTP status, or 0 if we got no usable reply
    this.code = code;
  }
}

// Sends one request to Sarvam and returns the JSON. `name` is only used in error messages.
export async function sarvam(name, path, { body, timeout = 30_000 } = {}) {
  let res;
  let json;
  try {
    res = await fetch(`https://api.sarvam.ai${path}`, {
      method: body ? "POST" : "GET",
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY },
      body,
      signal: AbortSignal.timeout(timeout),
    });
    json = await res.json();
  } catch (err) {
    throw new SarvamError(name, res?.status ?? 0, err.name);
  }
  // Speech errors put the code in `error.code`, Document AI in `code`.
  if (!res.ok) throw new SarvamError(name, res.status, json?.error?.code ?? json?.code ?? "unknown");
  return json;
}
