import { useEffect, useRef, useState } from "react";
import Head from "next/head";

const MAX_DURATION_MS = 5000; // hard cap per spec (section 7): never wait longer than this
const FADE_MS = 500;
const HOLD_AT_100_MS = 300;
const SESSION_KEY = "donsxd_intro_shown";

/**
 * App-level intro/loading screen. Renders on top of the app (the main
 * page stays mounted underneath the whole time, so there is never a
 * reload or a remount of the real app — this component just fades out).
 *
 * Video: public/intro.mp4 -> served at "/intro.mp4". Works fine even
 * before that file is added — a missing/failing video simply falls
 * back to a timed progress bar so the intro still finishes cleanly and
 * the site remains reachable (spec section 10).
 */
export default function IntroScreen({ onDone }) {
  const videoRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    let finished = false;
    let fallbackInterval = null;
    let usingRealProgress = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      clearInterval(fallbackInterval);
      clearTimeout(hardTimeout);
      setProgress(100);
      setTimeout(() => {
        setFadingOut(true);
        setTimeout(() => {
          try {
            sessionStorage.setItem(SESSION_KEY, "1");
          } catch {
            // sessionStorage unavailable (private mode, etc.) — not fatal,
            // the intro will just replay next time, which is harmless.
          }
          onDone();
        }, FADE_MS);
      }, HOLD_AT_100_MS);
    };

    // Hard safety net: whatever happens with the video, never block the
    // user for more than MAX_DURATION_MS.
    const hardTimeout = setTimeout(finish, MAX_DURATION_MS);

    const startFallbackProgress = () => {
      if (usingRealProgress) return;
      fallbackInterval = setInterval(() => {
        setProgress((p) => (usingRealProgress ? p : Math.min(p + 4, 96)));
      }, 120);
    };

    const video = videoRef.current;
    if (!video) {
      startFallbackProgress();
      return () => clearTimeout(hardTimeout);
    }

    const handleTimeUpdate = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        usingRealProgress = true;
        clearInterval(fallbackInterval);
        setProgress(Math.min((video.currentTime / video.duration) * 100, 99));
      }
    };
    const handleEnded = () => finish();
    const handleError = () => {
      setVideoFailed(true);
      startFallbackProgress();
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("error", handleError);

    // If the video hasn't started producing real progress shortly after
    // mount (slow network, codec issue, etc.), fall back so the bar
    // doesn't just sit frozen at 0%.
    const graceTimer = setTimeout(() => {
      if (!usingRealProgress) startFallbackProgress();
    }, 500);

    video.play().catch(() => {
      // Autoplay can be blocked in rare cases even when muted; the
      // fallback timer + hard timeout still take the user through.
      setVideoFailed(true);
      startFallbackProgress();
    });

    return () => {
      clearTimeout(hardTimeout);
      clearTimeout(graceTimer);
      clearInterval(fallbackInterval);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("error", handleError);
    };
  }, [onDone]);

  return (
    <>
      <Head>
        <link rel="preload" href="/intro.mp4" as="video" type="video/mp4" />
      </Head>
      <div className={"intro-screen" + (fadingOut ? " intro-fadeout" : "")}>
        <div className="intro-content">
          <div className="intro-video-wrap">
            {!videoFailed && (
              <video
                ref={videoRef}
                className="intro-video"
                src="/intro.mp4"
                muted
                playsInline
                autoPlay
                preload="auto"
              />
            )}
          </div>

          <div className="intro-loading-label">Loading</div>

          <div className="intro-progress-track">
            <div className="intro-progress-fill" style={{ width: `${progress}%` }} />
          </div>

          <div className="intro-dots">
            <span />
            <span />
            <span />
          </div>

          <div className="intro-brand">DONSXD MT5 AI</div>
        </div>
      </div>
    </>
  );
}
