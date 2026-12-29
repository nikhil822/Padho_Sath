import { clip } from "../strings.js";
import Icon from "../components/Icon.jsx";
import PlayButton from "../components/PlayButton.jsx";
import StoryScene from "../components/StoryScene.jsx";

// The first screen. It needs no server, so it works while the server wakes up.
export default function WelcomeScreen({ t, onDemo, onStart }) {
  return (
    <div className="stack welcome">
      <StoryScene />
      <div className="tagline-row">
        <p className="tagline">{t.tagline}</p>
        <PlayButton sounds={[clip(t, "tagline")]} label={t.listen} />
      </div>
      <div className="welcome-actions">
        <button className="quiet" onClick={onDemo}><Icon name="eye" /> {t.seeDemo}</button>
        <button className="primary" onClick={onStart}>{t.begin} <Icon name="right" /></button>
      </div>
    </div>
  );
}
