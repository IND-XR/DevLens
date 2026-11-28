const API =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export async function request(path, options = {}) {
  const token = localStorage.getItem("devlens_token");

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data =
    response.status === 204 ? null : await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Request failed");
  }

  return data;
}
