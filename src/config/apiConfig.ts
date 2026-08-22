/**
 * Centralized DevMind OS Frontend API Configuration
 * Resolves API URL from VITE_API_URL or defaults to http://localhost:4000
 */
export const BACKEND_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
export const API_BASE_URL = `${BACKEND_URL}/api/v1`;

export interface BackendHealthStatus {
  status: string;
  service: string;
  port: number;
  ai?: {
    provider: string;
    configured: boolean;
    available: boolean;
    model: string;
    status: string;
  };
}

/**
 * Health check helper with retry strategy
 */
export async function checkBackendHealth(retries = 6, initialDelayMs = 500): Promise<BackendHealthStatus | null> {
  let delay = initialDelayMs;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`${BACKEND_URL}/api/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.status === 'ok') {
          return data as BackendHealthStatus;
        }
      }
    } catch {
      // Backend starting up or not ready yet
    }
    if (i < retries - 1) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 1.5, 2500);
    }
  }
  return null;
}
