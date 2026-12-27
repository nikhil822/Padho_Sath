import { useCallback, useEffect, useState } from "react";

// Keeps the current screen in the browser's history, so the phone's back button works.
export function useHistory(home) {
  const [view, setView] = useState(() => window.history.state ?? home);

  useEffect(() => {
    const onBack = (event) => setView(event.state ?? home);
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, [home]);

  const open = useCallback((next, { replace = false } = {}) => {
    window.history[replace ? "replaceState" : "pushState"](next, "");
    setView(next);
    window.scrollTo(0, 0);
  }, []);

  return [view, open];
}
