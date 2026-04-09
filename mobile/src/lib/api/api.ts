import { fetch } from "expo/fetch";
import { Platform } from "react-native";
import { authClient } from "../auth/auth-client";

const baseUrl = (process.env.EXPO_PUBLIC_VIBECODE_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL)!;

interface ApiResponse<T> {
  data: T;
}

const request = async <T>(
  url: string,
  options: { method?: string; body?: string; headers?: Record<string, string> } = {}
): Promise<T> => {
  const cookieHeader = Platform.OS !== "web" ? (authClient.getCookie?.() ?? "") : "";
  const response = await fetch(`${baseUrl}${url}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get("content-type");
  if (contentType?.includes("application/json")) {
    const json = await response.json() as Record<string, unknown>;
    if (!response.ok) {
      const errMsg = (json.error as { message?: string } | undefined)?.message ?? `Request failed (${response.status})`;
      throw new Error(errMsg);
    }
    return (json as unknown as ApiResponse<T>).data;
  }
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return undefined as T;
};

// For multipart/form-data (file uploads) — uses globalThis.fetch (not expo/fetch)
// because expo/fetch does not support browser File/Blob FormData parts on web.
const requestRaw = async <T>(url: string, options: { method?: string; body?: BodyInit; headers?: Record<string, string> } = {}): Promise<T> => {
  const cookieHeader = Platform.OS !== "web" ? (authClient.getCookie?.() ?? "") : "";
  const nativeFetch = globalThis.fetch;
  const response = await nativeFetch(`${baseUrl}${url}`, {
    method: options.method,
    body: options.body,
    credentials: "include",
    headers: {
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...(options.headers ?? {}),
    },
  });
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get("content-type");
  if (contentType?.includes("application/json")) {
    const json = await response.json() as Record<string, unknown>;
    if (!response.ok) {
      const errMsg = (json.error as { message?: string } | undefined)?.message ?? `Request failed (${response.status})`;
      throw new Error(errMsg);
    }
    return (json as unknown as ApiResponse<T>).data;
  }
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return undefined as T;
};

export const api = {
  get: <T>(url: string) => request<T>(url),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  put: <T>(url: string, body: unknown) =>
    request<T>(url, { method: "PUT", body: JSON.stringify(body) }),
  delete: <T>(url: string) => request<T>(url, { method: "DELETE" }),
  patch: <T>(url: string, body: unknown) =>
    request<T>(url, { method: "PATCH", body: JSON.stringify(body) }),
  upload: <T>(url: string, formData: FormData) =>
    requestRaw<T>(url, { method: "POST", body: formData as unknown as BodyInit }),
};
