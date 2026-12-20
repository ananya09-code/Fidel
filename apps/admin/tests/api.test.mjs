import assert from "node:assert/strict";
import test from "node:test";
import { adminApi, ApiError, describeError, englishMeaning } from "../src/api.ts";

process.env.EXPO_PUBLIC_API_URL = "https://api.example.test/";

function fakeFetch(status, body, calls) {
  return async (url, init) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
}

const batch = {
  id: "b1", language_code: "om", speaker_id: "om-hawi", status: "running", content_type: "word",
  requested_size: 10, total_selected: 10, generated_count: 0, failed_count: 0,
  pending_review: 0, approved: 0, rejected: 0, failed: 0, complete: false,
};

test("every request sends the admin key to the configured API", async () => {
  const calls = [];
  const api = adminApi("secret-key", fakeFetch(200, [{ id: "om-hawi", name: "Hawi" }], calls));
  const voices = await api.voices("om");
  assert.deepEqual(voices, [{ id: "om-hawi", name: "Hawi" }]);
  assert.equal(calls[0].url, "https://api.example.test/api/audio-review/voices?language_code=om");
  assert.equal(calls[0].init.headers["X-Admin-Key"], "secret-key");
  assert.equal(calls[0].init.method, "GET");
});

test("starting a batch posts the language, voice, size and content type", async () => {
  const calls = [];
  const api = adminApi("k", fakeFetch(202, batch, calls));
  await api.startBatch(25, "om", "om-hawi", "sentence");
  assert.equal(calls[0].url, "https://api.example.test/api/audio-review/batches");
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].init.body), { batch_size: 25, language_code: "om", speaker_id: "om-hawi", content_type: "sentence" });
});

test("trim and reject send their bodies; empty reasons become null", async () => {
  const recording = { id: "r1", word_id: "w1", text: "nagaa", language_code: "om", speed: "normal", status: "approved" };
  const calls = [];
  const api = adminApi("k", fakeFetch(200, { recording }, calls));
  await api.trim("r1", 120, 900);
  await api.reject("r1", "   ");
  assert.deepEqual(JSON.parse(calls[0].init.body), { start_ms: 120, end_ms: 900 });
  assert.ok(calls[0].url.endsWith("/recordings/r1/trim"));
  assert.deepEqual(JSON.parse(calls[1].init.body), { reason: null });
});

test("recording filters leave out empty values", async () => {
  const calls = [];
  const api = adminApi("k", fakeFetch(200, { items: [], page: 1, page_size: 15, total: 0, total_pages: 0 }, calls));
  await api.recordings({ language: "am", status: "" }, 2, 15);
  assert.equal(calls[0].url, "https://api.example.test/api/audio-review/recordings?language_code=am&page=2&page_size=15");
});

test("server errors keep the API's message and explain a bad key", async () => {
  const api = adminApi("bad", fakeFetch(401, { detail: "Invalid or missing administrative key." }, []));
  await assert.rejects(api.summary("om"), (error) => error instanceof ApiError && error.status === 401);
  assert.equal(describeError(new ApiError("x", 401)), "The admin key was not accepted.");
  const conflict = adminApi("k", fakeFetch(409, { detail: "Recording is already approved." }, []));
  await assert.rejects(conflict.approve("r1"), /already approved/);
});

test("the English meaning is shown when there is one", () => {
  const base = { id: "r", word_id: "w", text: "t", language_code: "om", speed: "n", status: "pending", attempt: 1, has_audio: true };
  assert.equal(englishMeaning({ ...base, translations: [{ language_code: "am", meaning: "ሰላም" }, { language_code: "en", meaning: "peace" }] }), "peace");
  assert.equal(englishMeaning({ ...base, translations: [] }), null);
});
