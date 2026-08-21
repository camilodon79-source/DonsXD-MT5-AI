import { useEffect, useState } from "react";
import "../styles/globals.css";
import IntroScreen from "../components/IntroScreen";

const SESSION_KEY = "donsxd_intro_shown";

export default function App({ Component, pageProps }) {
  // Default true on both server and first client render (no flag known
  // yet) so there is no SSR/client markup mismatch. The sessionStorage
  // check below runs once, client-side only, right after mount.
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") setShowIntro(false);
    } catch {
      // sessionStorage unavailable — just show the intro, harmless.
    }
  }, []);

  return (
    <>
      {/* The real app is always mounted — the intro is only an overlay
          on top of it, so hiding it is never a page reload/remount. */}
      <Component {...pageProps} />
      {showIntro && <IntroScreen onDone={() => setShowIntro(false)} />}
    </>
  );
}
