import { useState } from "react";
import "../styles/globals.css";
import IntroScreen from "../components/IntroScreen";

export default function App({ Component, pageProps }) {
  // Always plays on every load/refresh — no sessionStorage skip.
  const [showIntro, setShowIntro] = useState(true);

  return (
    <>
      {/* The real app is always mounted — the intro is only an overlay
          on top of it, so hiding it is never a page reload/remount. */}
      <Component {...pageProps} />
      {showIntro && <IntroScreen onDone={() => setShowIntro(false)} />}
    </>
  );
}
