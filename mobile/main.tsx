import React from "react";
import { createRoot } from "react-dom/client";
import { Tracker } from "../src/components/tracker";
import "../src/styles.css";

function MobileApp() {
  return (
    <div className="min-h-screen w-full" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <Tracker />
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
