import { useCallback, useEffect, useRef, useState } from "react";

const MAX_MS = 25_000; // Sarvam accepts 30 seconds at most
const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]; // Safari uses mp4

const stopMic = (stream) => stream.getTracks().forEach((track) => track.stop());

// status: idle | starting | recording
// onDone(blob) gets the recording. onError(code) gets mic_denied, mic_missing or mic_failed.
export function useRecorder({ onDone, onError }) {
  const [status, setStatus] = useState("idle");
  const recorder = useRef(null);
  const timer = useRef(null);
  const mounted = useRef(true);
  const callbacks = useRef();

  useEffect(() => {
    callbacks.current = { onDone, onError };
  });

  // Turn the mic off if the screen closes.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      if (recorder.current) stopMic(recorder.current.stream);
    };
  }, []);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    // Browsers hide the mic on pages that aren't HTTPS or localhost.
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      return callbacks.current.onError("mic_missing");
    }
    setStatus("starting");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) return stopMic(stream);

      const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks = [];
      rec.ondataavailable = (event) => chunks.push(event.data);
      rec.onstop = () => {
        clearTimeout(timer.current);
        stopMic(stream);
        if (!mounted.current) return;
        setStatus("idle");
        const type = (rec.mimeType || "audio/webm").split(";")[0];
        callbacks.current.onDone(new Blob(chunks, { type }));
      };
      rec.start();
      recorder.current = rec;
      timer.current = setTimeout(stop, MAX_MS);
      setStatus("recording");
    } catch (err) {
      if (stream) stopMic(stream);
      if (!mounted.current) return;
      setStatus("idle");
      const codes = { NotAllowedError: "mic_denied", NotFoundError: "mic_missing" };
      callbacks.current.onError(codes[err.name] ?? "mic_failed");
    }
  }, [stop]);

  return { status, start, stop };
}
