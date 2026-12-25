import { postApiJson } from "./apiClient";

export function isAiEndpointUrl(url: string): boolean {
  return typeof url === "string" && url.includes("/api/");
}

export async function dispatchAiEndpoint<T = any>(endpoint: string, payload?: any): Promise<T> {
  return await postApiJson<T>(endpoint, payload || {});
}

export default { isAiEndpointUrl, dispatchAiEndpoint };
