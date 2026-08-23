import { useState } from "react";
import Head from "next/head";
import "../styles/globals.css";
import IntroScreen from "../components/IntroScreen";
import AmbientBackground from "../components/AmbientBackground";

export default function App({ Component, pageProps }) {
  // Always plays on every load/refresh — no sessionStorage skip.
  const [showIntro, setShowIntro] = useState(true);

  return (
    <>
      <Head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </Head>

      <AmbientBackground />

      {/* The real app is always mounted — the intro is only an overlay
          on top of it, so hiding it is never a page reload/remount. */}
      <Component {...pageProps} />
      {showIntro && <IntroScreen onDone={() => setShowIntro(false)} />}
    </>
  );
}
