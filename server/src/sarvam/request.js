export class SarvamError extends Error {
  constructor(path, status, code) {
    super(`Sarvam ${path} failed: ${status} ${code}`);
    this.status = status; // HTTP status, or 0 if we got no usable reply
    this.code = code;
  }
}

// Sends one request to Sarvam, as a form or as JSON, and returns the reply. `name` is only used in error messages.
export async function sarvam(name, path, { form, json, timeout = 30_000 } = {}) {
  let res;
  let reply;
  try {
    res = await fetch(`https://api.sarvam.ai${path}`, {
      method: form || json ? "POST" : "GET",
      headers: {
        "api-subscription-key": process.env.SARVAM_API_KEY,
        ...(json && { "content-type": "application/json" }),
      },
      body: json ? JSON.stringify(json) : form,
      signal: AbortSignal.timeout(timeout),
    });
    reply = await res.json();
  } catch (err) {
    throw new SarvamError(name, res?.status ?? 0, err.name);
  }
  // Speech errors put the code in `error.code`, Document AI in `code`.
  if (!res.ok) throw new SarvamError(name, res.status, reply?.error?.code ?? reply?.code ?? "unknown");
  return reply;
}
