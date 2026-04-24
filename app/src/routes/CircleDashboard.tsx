import { useEffect, useMemo, useState } from "react";
import { MiniKit } from "@worldcoin/minikit-js";
import { useParams } from "react-router-dom";
import { type Address, encodeFunctionData, isAddress } from "viem";
import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { MemberList } from "../components/MemberList";
import { RoundStatusCard } from "../components/RoundStatus";
import { useCircle } from "../hooks/useCircle";
import { useContribute } from "../hooks/useContribute";
import { useSendTx } from "../hooks/useSendTx";
import { abis, publicClient } from "../lib/viem";
import { formatUsdc } from "../lib/format";
import { useSession } from "../store";

export function CircleDashboard() {
  const { address: addressParam } = useParams();
  const circleAddress = isAddress(addressParam ?? "")
    ? (addressParam as Address)
    : undefined;

  const { summary, members, roundStatus, loading, error, refresh } = useCircle(circleAddress);
  const me = useSession((s) => s.address);

  const [contributedMap, setContributedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!circleAddress || !summary || members.length === 0) return;
    (async () => {
      const round = summary.currentRound;
      const flags = await Promise.all(
        members.map((m) =>
          publicClient.readContract({
            address: circleAddress,
            abi: abis.Kye,
            functionName: "hasContributed",
            args: [round, m],
          }),
        ),
      );
      const next: Record<string, boolean> = {};
      members.forEach((m, i) => {
        next[m.toLowerCase()] = Boolean(flags[i]);
      });
      setContributedMap(next);
    })();
  }, [circleAddress, summary, members]);

  const contribute = useContribute(
    circleAddress ?? "0x0000000000000000000000000000000000000000",
    summary?.contributionAmount ?? 0n,
  );
  const claim = useSendTx();

  const onClaim = async () => {
    if (!circleAddress) return;
    const data = encodeFunctionData({
      abi: abis.Kye,
      functionName: "claimPayout",
    });
    await claim.run([{ to: circleAddress, data }]);
    refresh();
  };

  const onInvite = async () => {
    if (!circleAddress) return;
    const link = `${window.location.origin}/join?circle=${circleAddress}`;
    if (MiniKit.isInstalled()) {
      await MiniKit.chat({
        message: `Join my Kye circle — verified-human rotating savings on World Chain:\n${link}`,
      });
    }
  };

  const onShare = async () => {
    if (!circleAddress) return;
    const link = `${window.location.origin}/join?circle=${circleAddress}`;
    if (MiniKit.isInstalled()) {
      await MiniKit.share({
        title: "Join my Kye circle",
        text: "Verified-human rotating savings on World Chain",
        url: link,
      });
    }
  };

  const isMe = useMemo(() => {
    if (!me || !summary || !roundStatus) return false;
    return roundStatus.recipient?.toLowerCase() === me.toLowerCase();
  }, [me, summary, roundStatus]);

  if (!circleAddress) {
    return (
      <div>
        <Header title="Kye" backTo="/home" />
        <div className="text-red-400">Invalid circle address.</div>
      </div>
    );
  }

  if (loading || !summary || !roundStatus) {
    return (
      <div>
        <Header title="Kye" backTo="/home" />
        <div className="text-white/60">Loading circle…</div>
      </div>
    );
  }

  const iAmMember = me && members.map((m) => m.toLowerCase()).includes(me.toLowerCase());
  const myContributed = me ? contributedMap[me.toLowerCase()] : false;
  const pot = summary.contributionAmount * summary.size;

  return (
    <div>
      <Header title="Kye" backTo="/home" />

      <RoundStatusCard summary={summary} roundStatus={roundStatus} />

      <section className="mt-6">
        <h3 className="text-sm uppercase tracking-wide text-white/50 mb-3">Members</h3>
        <MemberList
          members={members}
          recipient={roundStatus.recipient}
          hasContributed={(a) => contributedMap[a.toLowerCase()] ?? false}
          emptySlots={Math.max(0, Number(summary.size) - members.length)}
        />
      </section>

      <section className="mt-8 space-y-3">
        {summary.state === 0 && (
          <>
            <Button onClick={onInvite}>Invite via World Chat</Button>
            <Button variant="ghost" onClick={onShare}>
              Share invite link
            </Button>
          </>
        )}

        {summary.state === 1 && iAmMember && !myContributed && (
          <Button onClick={contribute.run} disabled={contribute.pending}>
            {contribute.pending
              ? "Contributing…"
              : `Contribute ${formatUsdc(summary.contributionAmount)} USDC`}
          </Button>
        )}

        {summary.state === 1 && isMe && roundStatus.payoutClaimable && (
          <Button onClick={onClaim} disabled={claim.pending}>
            {claim.pending ? "Claiming…" : `Claim ${formatUsdc(pot)} USDC payout`}
          </Button>
        )}

        {summary.state === 2 && (
          <div className="rounded-3xl border border-brand/40 bg-brand/10 p-5 text-center">
            <div className="text-brand text-lg font-bold">Circle complete</div>
            <div className="text-white/70 text-sm mt-1">Every member has been paid.</div>
          </div>
        )}

        {contribute.error && (
          <div className="text-red-400 text-sm">{contribute.error}</div>
        )}
        {claim.error && <div className="text-red-400 text-sm">{claim.error}</div>}
      </section>

      {error && <div className="mt-4 text-red-400 text-sm">{error}</div>}
    </div>
  );
}
