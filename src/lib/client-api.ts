export class ApiError extends Error {
  constructor(message: string, public code: string, public conflicts: string[] = []) {
    super(message);
  }
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError("No hay conexión. Intenta de nuevo.", "NETWORK_ERROR");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new ApiError(data?.message ?? "No pudimos completar la solicitud.", data?.error, data?.conflicts);
  }
  return data;
}

export function sendJson<T>(url: string, method: "POST" | "PATCH" | "DELETE", body: unknown) {
  return requestJson<T>(url, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}
