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
  file_too_large: "📷",
  text_missing: "✏️",
  text_too_long: "✏️",
};

export default function ErrorNotice({ code, t }) {
  return <Notice icon={ICONS[code] ?? "🔄"} text={t.errors[code] ?? t.errors.other} />;
}
