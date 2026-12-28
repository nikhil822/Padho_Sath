import { useEffect, useState } from "react";

function Thumbnail({ photo }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const next = URL.createObjectURL(photo);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [photo]);
  return url && <img src={url} alt="" />;
}

// The photos of one lesson, in reading order. problem: the number (from 0) of a photo that couldn't be read.
export default function PhotoTray({ photos, problem, disabled, onChange, t }) {
  const remove = (i) => onChange(photos.filter((_, n) => n !== i));
  const moveEarlier = (i) => {
    const next = [...photos];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  return (
    <ol className="tray">
      {photos.map((photo, i) => (
        <li key={i} className={problem === i ? "problem" : ""}>
          <div className="thumbnail">
            <Thumbnail photo={photo} />
            <span className="photo-number">{problem === i ? "⚠️ " : ""}{i + 1}</span>
          </div>
          <div className="tray-buttons">
            <button type="button" onClick={() => moveEarlier(i)} disabled={disabled || i === 0} aria-label={`${t.moveEarlier}: ${i + 1}`}>◀</button>
            <button type="button" onClick={() => remove(i)} disabled={disabled} aria-label={`${t.removePhoto}: ${i + 1}`}>✕</button>
          </div>
        </li>
      ))}
    </ol>
  );
}
