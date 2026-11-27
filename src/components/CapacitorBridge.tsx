"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function CapacitorBridge() {
  const router = useRouter();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
    void StatusBar.setBackgroundColor({ color: "#F4EFE4" }).catch(() => undefined);

    const urlHandlePromise = App.addListener("appUrlOpen", (event) => {
      try {
        const parsed = new URL(event.url);
        const target = `${parsed.pathname}${parsed.search}`;
        if (target.startsWith("/")) {
          router.push(target);
        }
      } catch {
        // Ignore malformed deep-link URLs
      }
    });

    const backHandlePromise = App.addListener("backButton", ({ canGoBack }) => {
      if (window.location.pathname === "/") {
        void App.exitApp();
        return;
      }
      if (canGoBack) {
        window.history.back();
        return;
      }
      router.push("/");
    });

    return () => {
      void urlHandlePromise.then((h) => h.remove());
      void backHandlePromise.then((h) => h.remove());
    };
  }, [router]);

  return null;
}
