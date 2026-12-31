export async function api(path, method = "GET", body) {
  let response;
  try {
    response = await fetch("/api/" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw Error("Unable to connect. Check your connection and try again.");
  }
  const data = await response
    .json()
    .catch(() => ({ error: "Server unavailable. Please try again." }));
  if (!response.ok || data.error) {
    if (response.status === 401 && !path.startsWith("auth/"))
      window.dispatchEvent(new Event("expired"));
    throw Object.assign(Error(data.error || "Request failed."), {
      status: response.status,
    });
  }
  return data;
}
