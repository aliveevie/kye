import { MiniKit } from "@worldcoin/minikit-js";

/**
 * Install MiniKit. No-op when running outside the World App webview
 * (dev-server preview, browsers). Components should branch on
 * `MiniKit.isInstalled()` to present a graceful fallback.
 */
export function installMiniKit(appId: `app_${string}`) {
  if (typeof window === "undefined") return;
  MiniKit.install(appId);
}

export { MiniKit };

export function isInsideWorldApp(): boolean {
  return MiniKit.isInstalled();
}
