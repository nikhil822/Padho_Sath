import Notice from "./Notice.jsx";

const ICONS = {
  mic_denied: "🎤",
  mic_missing: "🎤",
  mic_failed: "🎤",
  network: "📶",
  too_many_requests: "⏳",
  daily_limit: "🌙",
  photo_unreadable: "📷",
  photo_missing: "📷",
  too_many_photos: "📷",
  file_too_large: "📷",
  name_missing: "🧒",
  text_missing: "✏️",
  text_too_long: "✏️",
};

export default function ErrorNotice({ code, t }) {
  const known = t.errors[code] ? code : "other";
  return <Notice icon={ICONS[known] ?? "🔄"} text={t.errors[known]} voice={`error-${known}`} t={t} />;
}
