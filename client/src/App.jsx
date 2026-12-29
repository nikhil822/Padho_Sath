import { useCallback, useEffect, useState } from "react";
import { getPage, getReviews, saveParentLang, waitForServer } from "./api.js";
import { STRINGS } from "./strings.js";
import { useHistory } from "./useHistory.js";
import Icon from "./components/Icon.jsx";
import LanguageSwitch from "./components/LanguageSwitch.jsx";
import Notice from "./components/Notice.jsx";
import CheckTextScreen from "./screens/CheckTextScreen.jsx";
import DemoScreen from "./screens/DemoScreen.jsx";
import PagesScreen from "./screens/PagesScreen.jsx";
import ReadScreen from "./screens/ReadScreen.jsx";
import ReportScreen from "./screens/ReportScreen.jsx";
import RetellScreen from "./screens/RetellScreen.jsx";
import SetupScreen from "./screens/SetupScreen.jsx";
import WelcomeScreen from "./screens/WelcomeScreen.jsx";

const LANGUAGE_KEY = "padhosath-language";
const CHILD_KEY = "padhosath-child";
const HOME = { screen: "pages" };

export default function App() {
  const [lang, setLang] = useState(() => (localStorage.getItem(LANGUAGE_KEY) ?.startsWith("en") ? "en-IN" : "hi-IN"));
  const [child, setChild] = useState(() => JSON.parse(localStorage.getItem(CHILD_KEY)));
  const [server, setServer] = useState("checking"); // checking | waking | ready | down
  const [skip, setSkip] = useState(0); // days moved ahead by the demo button, until the app is reloaded
  const [view, open] = useHistory(HOME);
  const t = STRINGS[lang];
  const ready = server === "ready";

  // Tells screen readers and the browser's translator which language the page is in.
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem(LANGUAGE_KEY, lang);
  }, [lang]);

  // The server speaks to the parent in this language.
  useEffect(() => {
    if (ready && child) saveParentLang(child.id, lang);
  }, [ready, child, lang]);

  const connect = useCallback(async () => {
    setServer("checking");
    // Only mention waking up if the server is slow to answer.
    const slow = setTimeout(() => setServer("waking"), 1500);
    const ok = await waitForServer();
    clearTimeout(slow);
    setServer(ok ? "ready" : "down");
  }, []);

  useEffect(() => {
    connect();
  }, [connect]);

  function saveChild(next) {
    if (next) localStorage.setItem(CHILD_KEY, JSON.stringify(next));
    else localStorage.removeItem(CHILD_KEY);
    setChild(next);
    open(HOME, { replace: true });
  }

  // The first screen and the demo work without the server.
  const offline = !child && view.screen !== "setup";

  let screen;
  if (offline && view.screen === "demo") {
    screen = <DemoScreen t={t} onStart={() => open({ screen: "setup" }, { replace: true })} />;
  } else if (offline) {
    screen = <WelcomeScreen t={t} onDemo={() => open({ screen: "demo" })} onStart={() => open({ screen: "setup" })} />;
  } else if (!child) {
    screen = <SetupScreen t={t} ready={ready} onLanguage={setLang} onDone={saveChild} />;
  } else if (view.screen === "check") {
    screen = (
      <CheckTextScreen
        t={t}
        child={child}
        ready={ready}
        text={view.text}
        bookLang={view.bookLang}
        photoHash={view.photoHash}
        onSaved={(pageId) => open({ screen: "read", pageId }, { replace: true })}
      />
    );
  } else if (view.screen === "read") {
    const { pageId } = view;
    screen = (
      <ReadScreen
        key={pageId}
        t={t}
        child={child}
        ready={ready}
        load={() => getPage(pageId)}
        skip={skip}
        finishLabel={t.finish}
        onFinish={() => open({ screen: "report", pageId }, { replace: true })}
      />
    );
  } else if (view.screen === "retell") {
    screen = <RetellScreen t={t} ready={ready} pageId={view.pageId} onHome={() => window.history.back()} />;
  } else if (view.screen === "review") {
    screen = (
      <ReadScreen
        key="review"
        t={t}
        child={child}
        ready={ready}
        load={() => getReviews(child.id, skip)}
        skip={skip}
        finishLabel={t.finishReview}
        onFinish={() => open({ screen: "reviewed" }, { replace: true })}
      />
    );
  } else if (view.screen === "reviewed") {
    screen = (
      <div className="stack">
        <Notice icon="🎉" text={t.reviewsDone} voice="reviewsDone" t={t} />
        <div className="actions">
          <button className="primary" onClick={() => window.history.back()}>🏠 {t.myPages}</button>
        </div>
      </div>
    );
  } else if (view.screen === "report") {
    const { pageId } = view;
    screen = (
      <ReportScreen
        t={t}
        ready={ready}
        pageId={pageId}
        onRetell={() => open({ screen: "retell", pageId }, { replace: true })}
        onReadAgain={() => open({ screen: "read", pageId }, { replace: true })}
        onHome={() => window.history.back()}
      />
    );
  } else {
    screen = (
      <PagesScreen
        t={t}
        child={child}
        ready={ready}
        skip={skip}
        onSkip={() => setSkip(skip + 1)}
        onReview={() => open({ screen: "review" })}
        onOpenPage={(pageId) => open({ screen: "read", pageId })}
        onOpenReport={(pageId) => open({ screen: "report", pageId })}
        onCheckText={(page) => open({ screen: "check", ...page })}
        onChildLost={() => saveChild(null)}
      />
    );
  }

  return (
    <main className={`screen-${view.screen}`}>
      <header>
        {view.screen !== "pages" ? (
          <button className="back" onClick={() => window.history.back()} aria-label={t.back}><Icon name="left" /></button>
        ) : (
          <h1 translate="no"><Icon name="book" /> PadhoSath</h1>
        )}
        {(child || offline) && <LanguageSwitch lang={lang} onChange={setLang} label={t.chooseLanguage} />}
      </header>
      {!offline && server === "waking" && <Notice icon="🌅" text={t.waking} voice="waking" t={t} />}
      {!offline && server === "down" && (
        <Notice icon="wifi" text={t.down} voice="down" t={t}>
          <button className="secondary" onClick={connect}>🔄 {t.reconnect}</button>
        </Notice>
      )}
      {screen}
    </main>
  );
}
