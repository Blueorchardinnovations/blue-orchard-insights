import { api } from "@/lib/api/api";

export async function track(event: string, data?: Record<string, unknown>, screen?: string) {
  try {
    await api.post("/api/events", { event, data, screen });
  } catch {
    // never throw — tracking must be silent
  }
}
