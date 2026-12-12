/**
 * Runs once when the web server starts (Next.js's instrumentation hook). G7-1: the settings check, in Node only
 * (instrumentation-node.ts), imported here so the Edge runtime never sees it.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkWebSettings } = await import("./instrumentation-node");
  checkWebSettings();
}
