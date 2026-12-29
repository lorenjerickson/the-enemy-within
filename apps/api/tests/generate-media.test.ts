/** Generating a picture: it's made from its description, joins the world's media, and says plainly why when it can't be. */
import assert from "node:assert/strict";
import test from "node:test";
import { memoryObjects } from "@wanderlust/services";
import type { MakePicture } from "../src/deps.ts";
import { openAiPictures } from "../src/media/openai.ts";
import { setUp } from "./helpers.ts";

async function world(pictures: MakePicture | null) {
  const objects = memoryObjects(), t = await setUp([], undefined, undefined, undefined, undefined, objects, undefined, undefined, pictures), gm = await t.token("email|gm", "loren@example.test");
  await t.call("/me", gm);
  const w = (await t.call("/worlds", gm, { method: "POST", json: { name: "Valdris" } })).body.id as string;
  return { ...t, gm, w, objects, generate: (description: string, who = gm) => t.call(`/worlds/${w}/media/generate`, who, { method: "POST", json: { description } }) };
}
/** OpenAI, answering this. */
const answers = (status: number, body: unknown) => { const asked: { url: string; init: RequestInit }[] = []; return { asked, send: (async (url: string, init: RequestInit) => { asked.push({ url, init }); return new Response(JSON.stringify(body), { status }); }) as unknown as typeof fetch }; };

test("a described picture is made and is in the world's media", async () => {
  const ai = answers(200, { data: [{ b64_json: Buffer.from("a picture").toString("base64") }] });
  const x = await world(openAiPictures({ OPENAI_API_KEY: "k", OPENAI_IMAGE_MODEL: "some-model" }, ai.send));
  try {
    const long = "A halfling bard in a green coat, laughing, holding a battered lute, by firelight";
    const r = await x.generate(long);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.deepEqual([r.body.name, r.body.kind, r.body.contentType], ["A halfling bard in a green coat, laughing, holding a…", "image", "image/png"]);
    assert.equal(Buffer.from(x.objects.get(r.body.url)!).toString(), "a picture");
    assert.deepEqual((await x.call(`/worlds/${x.w}/media`, x.gm)).body.assets.map((a: any) => a.id), [r.body.id]);
    const [{ url, init }] = ai.asked as [{ url: string; init: RequestInit }];
    assert.deepEqual([url, (init.headers as Record<string, string>).authorization, JSON.parse(String(init.body))], ["https://api.openai.com/v1/images/generations", "Bearer k", { model: "some-model", prompt: long, n: 1, size: "1024x1024", output_format: "png" }]);
    assert.equal((await x.generate("")).status, 400);
    assert.ok([403, 404].includes((await x.generate("A cat", await x.token("email|someone", "someone@example.test"))).status), "it's the GM's own");
    assert.equal(ai.asked.length, 1, "nothing was asked for those");
  } finally { await x.app.close(); }
});

test("why a picture wasn't made is said, and nothing is left in the media", async () => {
  const why = async (pictures: MakePicture | null) => {
    const x = await world(pictures);
    try { const r = await x.generate("A cat"); assert.deepEqual((await x.call(`/worlds/${x.w}/media`, x.gm)).body.assets, []); return [r.status, r.body.reason, r.body.message]; } finally { await x.app.close(); }
  };
  const ai = (status: number, body: unknown) => openAiPictures({ OPENAI_API_KEY: "k" }, answers(status, body).send);
  assert.equal(openAiPictures({}), null);
  assert.deepEqual((await why(null)).slice(0, 2), [422, "no-generator"]);
  assert.deepEqual(await why(ai(400, { error: { message: "Your request was rejected by the safety system." } })), [422, "not-generated", "The picture wasn't made: Your request was rejected by the safety system."]);
  assert.deepEqual(await why(ai(401, { error: { message: "Incorrect API key provided: sk-abc" } })), [422, "not-generated", "The picture wasn't made: OpenAI didn't accept OPENAI_API_KEY."]);
  assert.deepEqual(await why(ai(200, { data: [] })), [422, "not-generated", "The picture wasn't made: OpenAI sent no picture."]);
  assert.deepEqual(await why(openAiPictures({ OPENAI_API_KEY: "k" }, (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch)), [422, "not-generated", "The picture wasn't made: OpenAI couldn't be reached."]);
});
