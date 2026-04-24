import { circleStateLabel, formatDuration, formatUsdc, shortAddr } from "../lib/format";
import type { CircleSummary, RoundStatus as RS } from "../hooks/useCircle";

export function RoundStatusCard({
  summary,
  roundStatus,
}: {
  summary: CircleSummary;
  roundStatus: RS;
}) {
  const pot = summary.contributionAmount * summary.size;
  return (
    <div className="rounded-3xl bg-white/5 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-white/50">Round</div>
          <div className="text-2xl font-bold">
            {Number(summary.currentRound) + 1} / {summary.size.toString()}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wide text-white/50">Status</div>
          <div className="text-lg font-semibold">{circleStateLabel(summary.state)}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <Stat label="Contribution" value={`${formatUsdc(summary.contributionAmount)} USDC`} />
        <Stat label="Pot" value={`${formatUsdc(pot)} USDC`} />
        <Stat label="Round length" value={formatDuration(Number(summary.roundDuration))} />
        <Stat
          label="Paid"
          value={`${roundStatus.contributedCount.toString()} / ${summary.size.toString()}`}
        />
      </div>

      {summary.state === 1 && roundStatus.recipient && (
        <div className="text-sm text-white/70">
          Current recipient: <span className="font-mono">{shortAddr(roundStatus.recipient)}</span>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-black/30 px-4 py-3">
      <div className="text-[10px] uppercase tracking-widest text-white/40">{label}</div>
      <div className="text-base font-semibold mt-1">{value}</div>
    </div>
  );
}
