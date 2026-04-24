import { MiniKit } from "@worldcoin/minikit-js";
import type { Address } from "viem";
import { shortAddr } from "../lib/format";

export function MemberList({
  members,
  recipient,
  hasContributed,
  emptySlots,
}: {
  members: Address[];
  recipient?: Address;
  hasContributed: (addr: Address) => boolean;
  emptySlots: number;
}) {
  return (
    <ul className="space-y-2">
      {members.map((m, i) => {
        const isRecipient = recipient && m.toLowerCase() === recipient.toLowerCase();
        const paid = hasContributed(m);
        return (
          <li
            key={m}
            className={`flex items-center justify-between rounded-2xl px-4 py-3 ${
              isRecipient ? "bg-brand/15 border border-brand/40" : "bg-white/5"
            }`}
          >
            <button
              type="button"
              className="flex items-center gap-3 text-left"
              onClick={() => {
                if (MiniKit.isInstalled()) {
                  MiniKit.showProfileCard(undefined, m);
                }
              }}
            >
              <span className="w-8 h-8 rounded-full bg-white/10 grid place-items-center text-xs font-semibold">
                {i + 1}
              </span>
              <span className="font-mono text-sm">{shortAddr(m)}</span>
              {isRecipient ? (
                <span className="text-xs uppercase tracking-wide text-brand">recipient</span>
              ) : null}
            </button>
            {paid ? (
              <span className="text-xs text-green-400">contributed</span>
            ) : (
              <span className="text-xs text-white/40">waiting</span>
            )}
          </li>
        );
      })}
      {Array.from({ length: emptySlots }).map((_, i) => (
        <li
          key={`empty-${i}`}
          className="flex items-center gap-3 rounded-2xl px-4 py-3 border border-dashed border-white/15 text-white/40"
        >
          <span className="w-8 h-8 rounded-full border border-dashed border-white/20" />
          <span className="text-sm">empty seat</span>
        </li>
      ))}
    </ul>
  );
}
