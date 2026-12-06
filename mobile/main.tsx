import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Tracker } from "../src/components/tracker";
import "../src/styles.css";

function IntroSplash({ onFinish }: { onFinish: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onFinish, 4100);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  return (
    <div className="intro-splash" role="presentation">
      <div className="intro-splash-mark">
        <svg className="intro-splash-title" viewBox="0 0 520 132" aria-label="Черта">
          <text x="50%" y="52%" textAnchor="middle" dominantBaseline="middle">Черта</text>
        </svg>
        <svg className="intro-splash-underline" viewBox="0 0 440 48" aria-hidden="true">
          <path d="M22 25 C78 4 106 39 166 20 S260 9 302 24 S375 36 418 13" />
          <path d="M35 31 C112 18 153 38 221 25 S340 18 405 28" />
        </svg>
        <p className="intro-splash-tagline">Начни с себя</p>
      </div>
    </div>
  );
}

function MobileApp() {
  const [showIntro, setShowIntro] = useState(true);

  return (
    <div className="min-h-screen w-full" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <Tracker />
      {showIntro && <IntroSplash onFinish={() => setShowIntro(false)} />}
    </div>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Не найден корневой элемент приложения");

createRoot(root).render(
  <React.StrictMode>
    <MobileApp />
  </React.StrictMode>,
);
