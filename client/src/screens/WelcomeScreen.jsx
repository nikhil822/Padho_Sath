import { clip } from "../strings.js";
import PlayButton from "../components/PlayButton.jsx";

// The first screen. It needs no server, so it works while the server wakes up.
export default function WelcomeScreen({ t, onDemo, onStart }) {
  return (
    <div className="stack welcome">
      <p className="welcome-art" aria-hidden="true">📷 → 🗣️ → 💛</p>
      <p className="tagline">{t.tagline}</p>
      <PlayButton sounds={[clip(t, "tagline")]} label={t.listen} />
      <div className="welcome-actions">
        <button className="secondary" onClick={onDemo}>👀 {t.seeDemo}</button>
        <button className="primary" onClick={onStart}>🚀 {t.begin}</button>
      </div>
    </div>
  );
}
