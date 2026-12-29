/**
 * Pictures made by OpenAI from a description, with the settings the old app used: OPENAI_API_KEY, and OPENAI_IMAGE_MODEL
 * to choose the model. https://developers.openai.com/api/reference/resources/images/methods/generate
 */
import { refused } from "@wanderlust/services";
import type { MakePicture } from "../deps.ts";
import type { Env } from "../settings.ts";

const LONGEST = 4 * 60_000;
const failed = (why: string) => refused("not-generated", `The picture wasn't made: ${why}`);

/** Null when there's no key. */
export function openAiPictures(env: Env, send: typeof fetch = fetch): MakePicture | null {
  const key = env.OPENAI_API_KEY?.trim(), model = env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-2.5-flare", at = env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1";
  if (!key) return null;
  return async (prompt) => {
    let r: Response, said: { data?: { b64_json?: string }[]; error?: { message?: string } } | null;
    try {
      r = await send(`${at}/images/generations`, {
        method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, signal: AbortSignal.timeout(LONGEST),
        body: JSON.stringify({ model, prompt, n: 1, size: "1024x1024", output_format: "png" }),
      });
      said = (await r.json().catch(() => null)) as typeof said;
    } catch (e) {
      throw failed((e as Error).name === "TimeoutError" ? "OpenAI took too long. Try again." : "OpenAI couldn't be reached.");
    }
    if (r.status === 401) throw failed("OpenAI didn't accept OPENAI_API_KEY."); // its own words have part of the key in them
    if (!r.ok) throw failed(said?.error?.message ?? `OpenAI answered ${r.status}.`);
    const data = said?.data?.[0]?.b64_json;
    if (!data) throw failed("OpenAI sent no picture.");
    return { bytes: new Uint8Array(Buffer.from(data, "base64")), contentType: "image/png" };
  };
}
