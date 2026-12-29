import { useEffect, useState } from "react";
import { getReport } from "../api.js";
import { clip } from "../strings.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Icon from "../components/Icon.jsx";
import Notice from "../components/Notice.jsx";
import PlayButton from "../components/PlayButton.jsx";
import WordButtons from "../components/WordButtons.jsx";

// Retelling can still give credit for something the child didn't say. Hidden until that is fixed.
const SHOW_RETELLING = false;

const LISTS = [
  { key: "skipped", icon: "ring" },
  { key: "different", icon: "again" },
  { key: "improved", icon: "star" },
];

export default function ReportScreen({ t, ready, pageId, onRetell, onReadAgain, onHome }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ready) return;
    let current = true;
    getReport(pageId).then(
      (reply) => current && setReport(reply),
      (err) => current && setError(err.message)
    );
    return () => {
      current = false;
    };
  }, [ready, pageId]);

  if (error) return <ErrorNotice code={error} t={t} />;
  if (!report) return <Notice icon="wait" text={t.preparing} />;

  return (
    <div className="stack two-part report">
      <section className={`report-top ${report.read === report.total ? "whole" : ""}`}>
        <h2>{t.report}</h2>
        <p className="report-count"><Icon name={report.read === report.total ? "star" : "book"} /> {report.read}/{report.total}</p>
        <p>{t.sentencesRead}</p>
        <div className="bar" aria-hidden="true"><span style={{ width: `${(100 * report.read) / report.total}%` }} /></div>
      </section>

      {report.text ? (
        <section className="coach">
          <PlayButton sounds={report.audio ?? [clip(t, "practiseTogether")]} label={t.listen} />
          <p lang={t.lang} translate="no">{report.text}</p>
        </section>
      ) : (
        <Notice icon="book" text={t.nothingRead} />
      )}

      {SHOW_RETELLING && report.read > 0 && <button className="primary" onClick={onRetell}>🗣️ {t.retell}</button>}

      <div className="part">
        {LISTS.filter(({ key }) => report[key].length > 0).map(({ key, icon }) => (
          <section key={key} className={`report-list ${key}`}>
            <h3><Icon name={icon} /> {t.reportLists[key]}</h3>
            <WordButtons words={report[key]} lang={report.bookLang} t={t} />
          </section>
        ))}
      </div>

      <div className="actions">
        <button className="secondary" onClick={onReadAgain}><Icon name="again" /> {t.readPageAgain}</button>
        <button className="primary" onClick={onHome}><Icon name="home" /> {t.myPages}</button>
      </div>
    </div>
  );
}
