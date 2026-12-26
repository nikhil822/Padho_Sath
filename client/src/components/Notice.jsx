// A message with an icon.
export default function Notice({ icon, text, children }) {
  return (
    <div className="notice" role="status">
      <span className="notice-icon" aria-hidden="true">{icon}</span>
      <div>
        <p className="notice-text">{text}</p>
        {children}
      </div>
    </div>
  );
}
