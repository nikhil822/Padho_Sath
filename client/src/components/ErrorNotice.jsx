import Notice from "./Notice.jsx";

const ICONS = {
  mic_denied: "mic",
  mic_missing: "mic",
  mic_failed: "mic",
  network: "wifi",
  too_many_requests: "wait",
  daily_limit: "moon",
  photo_unreadable: "camera",
  photo_missing: "camera",
  too_many_photos: "camera",
  file_too_large: "camera",
  name_missing: "child",
  text_missing: "pencil",
  text_too_long: "pencil",
};

export default function ErrorNotice({ code, t }) {
  const known = t.errors[code] ? code : "other";
  return <Notice icon={ICONS[known] ?? "again"} text={t.errors[known]} voice={`error-${known}`} t={t} />;
}
