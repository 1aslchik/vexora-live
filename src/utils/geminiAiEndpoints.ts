import { callGroqDirect, postApiJson, getApiJson } from "./apiClient";

export async function runGeminiEndpoint(payload: any): Promise<any> {
  return await callGroqDirect(payload);
}

export { callGroqDirect, postApiJson, getApiJson };
export default { runGeminiEndpoint, callGroqDirect, postApiJson, getApiJson };
