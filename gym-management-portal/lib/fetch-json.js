/**
 * Safely parse a fetch Response body as JSON without crashing on HTML 500/502 error pages.
 */
export async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}
