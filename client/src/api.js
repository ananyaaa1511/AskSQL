// Sent when the server says the token is expired or invalid.
// App listens for it and shows the login page again.
export const SESSION_EXPIRED_EVENT = "session-expired";

// fetch() for logged-in requests: adds the token, and logs out on 401.
export async function apiFetch(url, options = {}) {
  const token = localStorage.getItem("token");

  const response = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: "Bearer " + token,
    },
  });

  // 401 = "Not logged in" or "Invalid or expired token"
  if (response.status === 401) {
    localStorage.removeItem("token");
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  return response;
}

// Is there a saved token that has not expired yet?
// A JWT is three parts separated by dots; the middle part holds "exp",
// the expiry time in seconds. This only reads the date: the server still
// checks the signature on every request.
export function hasValidToken() {
  const token = localStorage.getItem("token");
  if (!token) return false;

  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(part));
    return typeof payload.exp === "number" && payload.exp * 1000 > Date.now();
  } catch {
    // Not a readable token
    return false;
  }
}
