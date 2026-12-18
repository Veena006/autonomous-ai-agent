import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import { AuthBootstrap } from "@/components/auth/AuthBootstrap";
import "@fontsource-variable/pixelify-sans";
import "@fontsource-variable/nunito";
import "@fontsource-variable/jetbrains-mono";
import "./index.css";

import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthBootstrap>
        <App />
      </AuthBootstrap>
    </BrowserRouter>
  </StrictMode>,
);