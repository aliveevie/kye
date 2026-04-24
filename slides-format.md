# Kye — Slides Format

A Marp/Slidev-compatible outline for the Kye pitch deck. Each slide is delimited by `---`.
Every slide has: **title**, **layout hint** in `[brackets]`, **body**, and *speaker notes*.

Target runtime: ~8 minutes (12 core slides + 3 backups). Live URLs and on-chain addresses are
already filled in — the deck is specific to the current Sepolia deployment, not a template.

---

## Slide 1 — Title
`[title / centered / full-bleed brand color]`

**Kye**
*Rotating savings circles for verified humans.*

Built on World Chain · Powered by World ID

> *notes:* Open on the logotype. Quiet. One breath. "Kye means 'circle' in Korean.
> It's the same idea used globally as susu, ajo, tanda, chama, hui, arisan.
> A billion people already bank this way. Software has never caught up — until now."

---

## Slide 2 — The Primitive
`[two-column · image left / text right]`

**A billion people already save this way.**

- 🇰🇷 kye  ·  🇳🇬 ajo  ·  🇲🇽 tanda  ·  🇬🇭 susu
- 🇰🇪 chama  ·  🇨🇳 hui  ·  🇮🇩 arisan
- Pool fixed amounts. Rotate the full pot. Repeat.
- **Works without banks. Breaks without trust.**

> *notes:* The oldest distributed finance primitive on earth. It's P2P, it's fair, it's social.
> What breaks it: Sybil attacks, defection, and friction moving money.

---

## Slide 3 — Why It's Stuck
`[three-up grid]`

**Trust** · You can't join a circle with strangers.
**Sybil** · One "friend" with five aliases drains everyone.
**Money movement** · Cash, Venmo, MPesa, bank rails — none of it composes.

> *notes:* Every attempt at "digital ROSCAs" has crashed on one of these three walls.
> The traditional workaround is: only do this with your village. That doesn't scale.

---

## Slide 4 — What World Unlocks
`[three-up grid with icons]`

**World ID** · Orb-verified proof of unique human, no identity required
**World Chain** · Gasless USDC via Permit2, 2-second blocks, 80M gas limit
**World Chat** · Native invite channel inside a 20M+ user app

*For the first time, all three walls fall at the same address.*

> *notes:* World ID solves Sybil without giving up privacy. World Chain solves money movement
> without asking users to understand gas. World Chat solves distribution. Kye is what happens
> when you compose all three.

---

## Slide 5 — Kye in One Sentence
`[full-bleed / center / extra large type]`

> **Invite verified humans to a circle. Everyone pays in each round. One member collects the full pot. The pot rotates until every member has been paid.**

*No owner. No admin. No database. Just a smart contract and the World App.*

> *notes:* Pause. Let it land. The contract IS the product.

---

## Slide 6 — The User Loop
`[4-panel storyboard, mobile screenshots]`

1. **Sign in with World** — SIWE via `MiniKit.walletAuth`
2. **Create a circle** — pick USDC amount, size, round length
3. **Invite via World Chat** — one tap, native chat sheet
4. **Contribute** → **Claim** — Permit2-bundled USDC, gasless

> *notes:* Four taps. No seed phrases. No approvals to forget. No gas. One member claims per round;
> the UI shows exactly whose turn it is.

---

## Slide 7 — Circle State Machine
`[state diagram]`

```
  Forming  ──(members.length == size)──▶  Active
                                           │
           (every round claimed) ◀─────────┤ round N
                                           │
                                           ▼
                                        Completed
```

- `join(proof)` — World ID gated, one seat per human per circle
- `contribute()` — Permit2-pulled, tracked per round
- `claimPayout()` — only the current recipient, only when all paid

> *notes:* The entire state machine is ~200 lines of Solidity. No owner, no upgrade path.
> Each circle is its own contract instance.

---

## Slide 8 — Architecture
`[system diagram — matches architecture.md section 1]`

```
World App (webview)  →  Vite + React Mini App
                         ├── MiniKit (walletAuth, sendTransaction, chat, share)
                         └── IDKit (on join)
                               ↓
                  Stateless Signer (RP sig · /verify-proof · SIWE nonce)
                               ↓
                    World Chain — Kye.sol + KyeFactory.sol
                    (source of truth for every member, round, payout)
```

- **No database. No indexer. No sync bugs.**
- `viem` reads struct-packed view functions — one RPC call per screen.

> *notes:* The signer exists only because the RP signing key must not live in the browser.
> Everything else is chain reads.

---

## Slide 9 — Security by Construction
`[bullet list + callout]`

- **Nullifier uniqueness** enforced on-chain — `mapping(uint256 => bool)` per circle
- **Permit2 `expiration = 0`** — allowance consumed same-tx, no dangling approvals
- **Ownerless + immutable** — no admin keys, no rug, no upgrade vector
- **SIWE nonce server-issued** — ≥16 hex chars, 5-minute TTL, one-shot
- **Simulation-before-submit** — MiniKit runs `eth_call` before every user op

> *notes:* We didn't bolt on security. The contract surface is tiny specifically so it can be
> audited on a whiteboard.

---

## Slide 10 — What's Live Today
`[big monospace card]`

**Deployed — World Chain Sepolia (chainId 4801)**

```
KyeFactory: 0x4177bF2196151A05A51f7928988afd3Fe7B6e949
Example:    0xd163a27e971E3bE3530d270C9203E46F049Bc032
Explorer:   worldchain-sepolia.explorer.alchemy.com
```

- 21 / 21 Foundry tests passing
- Full Mini App build green · signer & RPC wired end-to-end
- `circleCount()` returns `1` on the live factory

> *notes:* This isn't a mockup. Hit the explorer link. The circle is deployed, state is
> readable right now, the join/contribute/claim paths are one Developer Portal registration
> away from live.

---

## Slide 11 — Roadmap
`[horizontal timeline]`

**Q3** — Mainnet deploy · World Developer Portal listing · first 100 circles
**Q4** — Late-payment policies (grace windows, soft-slashing) · multi-asset (WLD)
**Q1** — Circle discovery (public, invite-only, geo) · reputation signal across circles
**Q2** — Cross-chain settlement · remittance corridors

> *notes:* We start narrow: closed circles between friends, USDC only, no penalties.
> Each expansion unlocks a bigger market without breaking the minimal on-chain surface.

---

## Slide 12 — The Ask / CTA
`[full-bleed / two CTAs]`

**Open Kye inside World App** — scan the QR
**Start your first circle today** — 3 seats, any amount, 5-minute rounds

*Every verified human is one tap from saving with strangers.*

> *notes:* End strong. One QR code on-screen. Hand the mic back.

---

## Backup A — FAQ
`[Q&A list]`

- **What if someone doesn't pay?** That round's payout is blocked. Grace-window logic ships Q4.
- **Can one person join many circles?** Yes — per-contract nullifier maps are isolated.
- **Can one person claim two seats in the same circle?** No — World ID enforces uniqueness on-chain.
- **Who holds the pot between rounds?** The `Kye` contract. No custodian, no multisig.
- **What if World ID gets deprecated?** Each `Kye` is independent; existing circles keep running.
- **Gas?** Gasless for users (World Chain sponsors via Permit2 + paymaster).

---

## Backup B — Tech Stack
`[two-column]`

**On-chain**
- Solidity 0.8.24 · Foundry
- `IWorldID` router (Orb groupId=1)
- Permit2 AllowanceTransfer (canonical `0x0000…78BA3`)
- USDC on World Chain

**Off-chain**
- Vite + React 19 · Tailwind · viem · zustand
- MiniKit 2.0 · IDKit 4.x · `verifySiweMessage`
- Stateless Node signer (Express, ~200 LOC)

---

## Backup C — Numbers
`[stat grid]`

- **Contract LOC:** ~200 (Kye) + ~100 (Factory)
- **Test coverage:** 21 cases — join replay, Permit2 pull, claim gating, full loop, cross-circle
- **Bundle size:** 580 KB JS + 746 KB WASM (gzipped: 175 + 305 KB)
- **First-use friction:** 1 SIWE tap + 1 World ID sheet (once per circle)
- **Cold read → rendered dashboard:** 3 view calls, no waterfall

> *notes:* We optimized for the smallest thing that works. Expansion should never add
> sync bugs — only new on-chain functions.

---

## Presenter Checklist
- [ ] Set phone to "Do Not Disturb" — live demo inside World App
- [ ] Confirm wallet has Sepolia ETH + USDC before demo
- [ ] Pre-create one test circle so the dashboard isn't empty on first open
- [ ] Have the Worldscan tab cued up to the factory address
- [ ] Fallback: screen-record of the full loop in case of network flake
