// Page photo to text with Document AI. It runs as a job: start it, then ask until it's done.
// Docs: https://docs.sarvam.ai/doc-ai/parse/response-format.md
import { sarvam } from "./request.js";
import { blocksToText } from "../lib/pageText.js";

const JOBS = "/doc-ai/v1/job";
const FINISHED = ["completed", "partially_completed", "failed", "rejected"];

export async function startPageJob({ photo, mimeType, language }) {
  const form = new FormData();
  form.append("file", new Blob([photo], { type: mimeType }), `page.${mimeType.split("/")[1]}`);
  form.append("language", language);
  const { job_id: jobId } = await sarvam("parse", `${JOBS}/parse`, { body: form, timeout: 60_000 });
  return jobId;
}

// Returns { status: "working" | "done" | "failed", text? }
export async function getPageJob(jobId) {
  const { status } = await sarvam("parse status", `${JOBS}/${jobId}/status`);
  if (!FINISHED.includes(status)) return { status: "working" };
  if (status === "failed" || status === "rejected") return { status: "failed" };

  // /results gives text blocks as JSON, so there's no ZIP to unpack.
  const { documents } = await sarvam("parse results", `${JOBS}/${jobId}/results`);
  const text = blocksToText(documents ?? []);
  return text ? { status: "done", text } : { status: "failed" };
}
