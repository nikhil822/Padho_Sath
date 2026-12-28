import { clip } from "../strings.js";
import PlayButton from "./PlayButton.jsx";

// A message with an icon. `voice` is the name of a recorded clip in public/voice/<language>.
export default function Notice({ icon, text, voice, t, children }) {
  return (
    <div className="notice" role="status">
      <span className="notice-icon" aria-hidden="true">{icon}</span>
      <div className="notice-body">
        <p className="notice-text">{text}</p>
        {children}
      </div>
      {voice && <PlayButton sounds={[clip(t, voice)]} label={t.listen} />}
    </div>
  );
}
