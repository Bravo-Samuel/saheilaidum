import { useEffect } from "react";

/**
 * Registers the lightweight offline fallback worker in production builds.
 * It deliberately does not cache authenticated pages, private room content,
 * API responses, or media.
 */
export function PwaRegistrar() {
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

    const register = () => {
      void navigator.serviceWorker
        .register("/service-worker.js", { scope: "/" })
        .catch((error: unknown) => {
          console.error("[pwa] Service worker registration failed:", error);
        });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }

    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
