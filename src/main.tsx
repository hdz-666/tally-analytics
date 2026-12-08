// First: pins dayjs to English before any library can switch it.
import "./lib/dayjs";
// Early, so Android's one-time install offer isn't missed.
import "./lib/pwa";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/mobile.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
