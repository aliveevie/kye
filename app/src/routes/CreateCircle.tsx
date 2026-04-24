import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { type Address, decodeEventLog, encodeFunctionData, keccak256, stringToHex } from "viem";
import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { useSendTx } from "../hooks/useSendTx";
import { env } from "../lib/env";
import { parseUsdc } from "../lib/format";
import { abis, publicClient } from "../lib/viem";

export function CreateCircle() {
  const navigate = useNavigate();
  const { run, pending, error } = useSendTx();

  const [amount, setAmount] = useState("1");
  const [size, setSize] = useState("3");
  const [roundHours, setRoundHours] = useState("168"); // 7 days

  const submit = async () => {
    const saltHex = keccak256(stringToHex(`kye:${Date.now()}:${Math.random()}`));
    const data = encodeFunctionData({
      abi: abis.KyeFactory,
      functionName: "createCircle",
      args: [
        parseUsdc(amount),
        BigInt(Math.max(1, Number(roundHours)) * 3600),
        BigInt(Math.max(2, Number(size))),
        saltHex,
      ],
    });

    const userOpHash = await run([{ to: env.factoryAddress, data }]);
    if (!userOpHash) return;

    // Wait for settlement and extract the circle address from the CircleCreated event.
    const receipt = await waitForReceipt(userOpHash).catch(() => null);
    if (!receipt) {
      navigate("/home");
      return;
    }

    const circleAddr = findCircleFromLogs(receipt.logs);
    if (circleAddr) {
      navigate(`/circle/${circleAddr}`);
    } else {
      navigate("/home");
    }
  };

  return (
    <div>
      <Header title="Kye" backTo="/home" />
      <h2 className="text-xl font-bold mb-4">Create a circle</h2>

      <div className="space-y-4">
        <Field label="Contribution per round (USDC)">
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-white/5 rounded-2xl px-4 py-3 outline-none"
          />
        </Field>
        <Field label="Circle size (seats)">
          <input
            type="number"
            min="2"
            step="1"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="w-full bg-white/5 rounded-2xl px-4 py-3 outline-none"
          />
        </Field>
        <Field label="Round length (hours)">
          <input
            type="number"
            min="1"
            step="1"
            value={roundHours}
            onChange={(e) => setRoundHours(e.target.value)}
            className="w-full bg-white/5 rounded-2xl px-4 py-3 outline-none"
          />
        </Field>
      </div>

      <div className="mt-8 space-y-3">
        <Button onClick={submit} disabled={pending}>
          {pending ? "Creating…" : "Create circle"}
        </Button>
        {error && <div className="text-red-400 text-sm">{error}</div>}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-xs uppercase tracking-wide text-white/50 mb-2">{label}</div>
      {children}
    </label>
  );
}

async function waitForReceipt(userOpHash: string) {
  // Resolve userOp → final tx via the Developer Portal.
  for (let i = 0; i < 20; i++) {
    const res = await fetch(
      `https://developer.world.org/api/v2/minikit/userop/${userOpHash}`,
    );
    if (res.ok) {
      const data = (await res.json()) as {
        transaction_hash?: string;
        status?: string;
      };
      if (data.status === "mined" && data.transaction_hash) {
        return publicClient.getTransactionReceipt({
          hash: data.transaction_hash as `0x${string}`,
        });
      }
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return null;
}

function findCircleFromLogs(logs: readonly { address: `0x${string}`; topics: string[]; data: `0x${string}` }[]) {
  for (const log of logs) {
    try {
      const parsed = decodeEventLog({
        abi: abis.KyeFactory,
        data: log.data,
        topics: log.topics as [`0x${string}`, ...`0x${string}`[]],
      });
      if (parsed.eventName === "CircleCreated") {
        const args = parsed.args as unknown as { circle: Address };
        return args.circle;
      }
    } catch {
      // not our event
    }
  }
  return null;
}
