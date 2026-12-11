export async function api(path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Connection to ConsultTime was interrupted. If you submitted a verification code, try signing in before registering again.");
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`ConsultTime returned an unreadable response (HTTP ${response.status}). Check the backend connection.`);
  }
  if (!response.ok)
    throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}
