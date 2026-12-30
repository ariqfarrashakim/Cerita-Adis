import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/usePWAInstall";

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-[68px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-amber text-white text-xs font-semibold shadow-md inline-flex items-center gap-1.5 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Sedang offline — data tersinkron saat terhubung kembali</span>
    </div>
  );
};
