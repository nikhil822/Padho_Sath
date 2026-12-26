// A message with an icon, Hindi first and English below.
export default function Notice({ icon, hi, en, children }) {
  return (
    <div className="notice" role="status">
      <span className="notice-icon" aria-hidden="true">{icon}</span>
      <div>
        <p className="notice-hi">{hi}</p>
        <p className="notice-en" lang="en">{en}</p>
        {children}
      </div>
    </div>
  );
}
