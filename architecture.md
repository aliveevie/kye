# Kye — Architecture

**Verified-human rotating savings circles on World Chain.**

Kye is a World App Mini App where verified humans form a savings circle, contribute a fixed amount each round, and one member receives the full pot per round until every member has been paid. World ID guarantees one-human-one-seat per circle. World Chain makes contributions gasless. World Chat handles invites and coordination.

The name comes from the Korean rotating savings tradition (계 / kye) — the same primitive exists globally as susu, ajo, tanda, chama, hui, and arisan.

---

## 1. System Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                       WORLD APP (Webview)                         │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │  Kye Mini App (Vite + React + MiniKit 2.0)               │    │
│  │  • Wallet Auth (SIWE)     • IDKit Verify (per-circle)    │    │
│  │  • Send Transaction       • Share / Chat                 │    │
│  │  • Profile Card           • Quick Actions                │    │
│  └────────────────┬────────────────────────┬────────────────┘    │
└───────────────────┼────────────────────────┼─────────────────────┘
                    │ HTTPS                  │ MiniKit bridge
                    ▼                        ▼
        ┌───────────────────────┐   ┌─────────────────────────┐
        │  Stateless signer API │   │  World App native       │
        │  (two endpoints)      │   │  • Wallet signing       │
        │  POST /rp-signature   │   │  • Permit2 approvals    │
        │  POST /verify-proof   │   │  • IDKit sheet          │
        │                       │   │  • SIWE drawer          │
        │  No DB. No sessions.  │   └─────────────────────────┘
        │  Holds RP signing key │
        │  + proxies /v4/verify │
        └──────────┬────────────┘
                   │
                   ▼
      ┌──────────────────────────┐      ┌──────────────────────┐
      │  viem public client      │◄────►│ Developer Portal API │
      │  (reads contract state   │      │ /v4/verify/{rp_id}   │
      │   directly from chain    │      │ /v2/minikit/userop/* │
      │   for UI rendering)      │      └──────────────────────┘
      └──────────┬───────────────┘
                 │
                 ▼
    ┌──────────────────────────────────────────────────────────┐
    │              WORLD CHAIN (chainId 480)                    │
    │  ┌────────────────────────────────────────────────┐      │
    │  │ KyeFactory.sol                                  │      │
    │  │  └─► deploys Kye circle instances              │      │
    │  │                                                 │      │
    │  │ Kye.sol  (one per circle)                       │      │
    │  │  • join(worldIdProof)                          │      │
    │  │  • contribute()  via Permit2                    │      │
    │  │  • claimPayout()                                │      │
    │  │  • state: Forming / Active / Completed          │      │
    │  │                                                 │      │
    │  │ All circle state lives ON-CHAIN — no DB needed │      │
    │  │                                                 │      │
    │  │ External: WorldIdVerifier, USDC, Permit2       │      │
    │  │ Permit2 = 0x000000000022D473030F116dDEE9F6...  │      │
    │  └────────────────────────────────────────────────┘      │
    └──────────────────────────────────────────────────────────┘
```

### Design principle: on-chain is the database

There is no Postgres, no indexer, no notifications service, no session store. The contract is the source of truth. The frontend reads circle state directly via `viem` public client calls, and the only server-side code exists because the RP signing key and the `/v4/verify` proxy *must* live on a server per the docs.

---

## 2. Two Things That Are Commonly Wrong (Baked Into This Design)

Straight from the current World docs:

1. **Login = Wallet Auth (SIWE). World ID = action-scoped verification.** The docs say explicitly: *"Use Wallet Authentication as the primary auth flow. Do not use the Verify command for login purposes."* World ID is used *only* to gate joining a circle, because that's the per-circle unique-human check. Signing into the app itself is SIWE via `MiniKit.commandsAsync.walletAuth`.

2. **`MiniKit.commandsAsync.chat` is user-initiated message sharing.** It opens World Chat with a pre-filled message the *user* sends — perfect for circle invites. It is not a programmatic bot API. Kye uses it exactly as designed: users invite friends via World Chat; everything else lives on-chain.

---

## 3. Smart Contracts (World Chain, chainId 480)

### `KyeFactory.sol`

Deploys circles and indexes them. Emits `CircleCreated(address circle, address creator, bytes32 circleId)`. Holds an array of all circles so the UI can enumerate without an indexer.

### `Kye.sol` — one instance per circle

**State**

| Field | Purpose |
|---|---|
| `bytes32 circleId` | keccak256(factory, creator, salt); used as the World ID `signal` so each circle gets its own nullifier space |
| `address[] members` | Ordered seat list — index = payout order |
| `mapping(uint256 => bool) usedNullifiers` | World ID replay guard, scoped to this circle |
| `mapping(uint256 => mapping(address => bool)) contributedThisRound` | Per-round contribution tracking |
| `address asset` | USDC on World Chain |
| `uint256 contributionAmount` | Fixed per-round contribution |
| `uint256 roundDuration` | Seconds per round (e.g. 7 days) |
| `uint256 size` | Total seats |
| `uint256 currentRound` | 0-indexed |
| `uint256 roundStart` | Timestamp of current round start |
| `State state` | `Forming` → `Active` → `Completed` |

**Core functions**

- `join(WorldIdProof proof)` — verifies the proof via the World ID verifier contract using `circleId` as the signal and a fixed `actionId`. Checks nullifier not used, adds caller to `members`, transitions to `Active` when `members.length == size`.
- `contribute()` — pulls `contributionAmount` of USDC via `permit2.transferFrom(msg.sender, address(this), amount, asset)`. Marks contributed. The Permit2 allowance is set in the same user op batch from the frontend (per the Send Transaction docs).
- `claimPayout()` — only callable by the current round's recipient (derived from `members[currentRound]`), only if all members have contributed this round. Transfers `contributionAmount * size` USDC. Advances `currentRound`. Transitions to `Completed` when `currentRound == size`.
- View helpers read by the frontend: `getMembers()`, `getCurrentRecipient()`, `getRoundStatus()`, `getMissingContributors()`, `getCircleSummary()` — return struct-packed data so the UI makes one call per screen.

**Events** — `Joined`, `Contributed`, `PaidOut`, `RoundAdvanced`, `Completed`. Used only for UX feedback (viem `watchContractEvent`) and block-explorer visibility.

**Design decisions**

- **No onchain late-payment logic.** If a member fails to contribute, the payout for that round cannot be claimed. Tiny contract surface, easy to audit, easy to demo.
- **No owner, no upgradability.** Each circle is immutable and self-contained.
- **Nullifier scoping**: `signal = circleId` means the same human can join many different circles (correct) but exactly one seat per circle (the guarantee that matters).

---

## 4. Mini App Frontend (Vite + React + MiniKit 2.0)

**Stack**

- Vite 5 + React 18 + TypeScript
- `@worldcoin/minikit-js` — MiniKit commands
- `@worldcoin/idkit-core` v4.x — World ID verification flow
- `@worldcoin/minikit-react` — `useUserOperationReceipt`
- `viem` — contract encoding, World Chain public client, event watching
- Tailwind CSS
- `zustand` for light client-side state (selected circle, UI modals)
- React Router v6 for navigation

**Why Vite over Next.js**

This is a client-rendered Mini App running inside a webview. No SSR, no server components, no route-level data fetching. Vite gives a smaller bundle, faster dev server, and matches the mental model — the UI is a thin client over the smart contract.

**Project layout**

```
kye/
├── contracts/                          # Foundry
│   ├── src/
│   │   ├── KyeFactory.sol
│   │   ├── Kye.sol
│   │   └── interfaces/
│   │       ├── IWorldID.sol
│   │       └── IPermit2.sol
│   ├── test/
│   │   ├── Kye.t.sol
│   │   └── KyeFactory.t.sol
│   ├── script/Deploy.s.sol
│   └── foundry.toml
├── app/                                # Vite + React
│   ├── index.html
│   ├── vite.config.ts
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── routes/
│   │   │   ├── Landing.tsx
│   │   │   ├── Home.tsx
│   │   │   ├── CreateCircle.tsx
│   │   │   ├── JoinCircle.tsx
│   │   │   └── CircleDashboard.tsx
│   │   ├── components/
│   │   │   ├── ConnectButton.tsx
│   │   │   ├── MemberList.tsx
│   │   │   ├── RoundStatus.tsx
│   │   │   └── ContributeButton.tsx
│   │   ├── hooks/
│   │   │   ├── useSiwe.ts
│   │   │   ├── useCircle.ts
│   │   │   └── useContribute.ts
│   │   ├── lib/
│   │   │   ├── minikit.ts
│   │   │   ├── idkit.ts
│   │   │   ├── viem.ts
│   │   │   └── abi/
│   │   └── store.ts                    # zustand
│   └── package.json
└── signer/                             # Stateless serverless function
    ├── src/
    │   ├── rp-signature.ts             # signs IDKit request
    │   └── verify-proof.ts             # proxies /v4/verify
    └── package.json
```

**Screens**

1. **Landing** — "Sign in with World" button → `MiniKit.commandsAsync.walletAuth`
2. **Home** — list of circles the connected wallet belongs to (read from `KyeFactory.getCirclesForMember(address)`)
3. **Create Circle** — form (amount, size, round duration) → `sendTransaction` to `KyeFactory.createCircle`
4. **Join Circle** — entered via invite link `?circle=0x...`; runs IDKit flow → `sendTransaction` to `kye.join(proof)`
5. **Circle Dashboard** — round status, member list with profile cards, contribute button, claim button when eligible; "Invite" CTA uses `MiniKit.commandsAsync.chat` and `MiniKit.commandsAsync.share`

**MiniKit commands in use**

| Command | Where | Why |
|---|---|---|
| `walletAuth` | Landing | SIWE — the official login flow |
| `sendTransaction` | Create / Join / Contribute / Claim | Bundles Permit2 approval + call in one user op |
| IDKit (`@worldcoin/idkit-core`) | Join | Replaces the deprecated `MiniKit.verify` |
| `chat` | Invite friends | User-driven invite message into World Chat |
| `share` | Share invite link | Native share sheet |
| `showProfileCard` | Member list | Native profile view per member |

**State management**

- **Persistent state**: the contract. Every circle field, every contribution, every payout is read from chain.
- **Ephemeral UI state**: zustand store (selected circle, pending tx status, modal open/closed).
- No localStorage, no cache, no user profile table.

---

## 5. Signing Service (Stateless)

The only reason a server exists at all: the RP signing key must not live in the client, and `/v4/verify` must be hit server-side per docs.

Deployed as two serverless functions (Vercel / Cloudflare Workers / Railway — any works):

### `POST /rp-signature`

```
Input:  { action: string }
Output: { sig, nonce, created_at, expires_at }
```

Calls `signRequest` from `@worldcoin/idkit-core/signing` using `RP_SIGNING_KEY` from env. Returns the RP signature so the frontend can attach it to the IDKit request.

### `POST /verify-proof`

```
Input:  IDKitResult payload
Output: { valid: boolean }
```

Forwards the IDKit payload unchanged to `POST https://developer.world.org/api/v4/verify/{rp_id}`. Returns `{ valid: true }` on 2xx — the contract itself enforces nullifier uniqueness on-chain, so no database-backed replay table is needed.

**Environment (server)**

```
RP_ID
RP_SIGNING_KEY
```

**Environment (client)**

```
VITE_APP_ID
VITE_RP_ID
VITE_WORLDCHAIN_RPC_URL
VITE_FACTORY_ADDRESS
VITE_SIGNER_BASE_URL
```

---

## 6. User Flows

### A. User creates a circle

1. Open Mini App → tap **Sign in with World** → `walletAuth` → `MiniKit.walletAddress` populated
2. Tap **Create Circle** → pick USDC amount, size, round duration
3. Frontend: `MiniKit.sendTransaction({ transactions: [factory.createCircle(...)] })`
4. `useUserOperationReceipt` resolves → contract address read from the `CircleCreated` event in the receipt
5. Navigate to dashboard — circle state read directly from chain
6. Tap **Invite** → `MiniKit.commandsAsync.chat({ message: inviteLink, to: [friends] })`

### B. User joins via invite

1. Invite link opens Mini App with `?circle=0xabc...`
2. `walletAuth` if not already signed in
3. Tap **Join this Kye** → frontend calls `/rp-signature` → opens IDKit sheet with `action = "join-circle"`, `signal = circleId`
4. Frontend posts the returned payload to `/verify-proof`
5. On success, frontend sends `kye.join(proof)` via `sendTransaction`
6. Once `members.length == size`, contract flips to `Active`; all clients watching the circle see the state change via `viem.watchContractEvent`

### C. Contribution + payout

1. Member opens the circle — UI reads `getRoundStatus()` and shows contribute button if eligible
2. Tap **Contribute** → frontend builds a single `sendTransaction` with:
   - `permit2.approve(USDC, kye, amount, 0)` — expiration = 0, consumed same-tx
   - `kye.contribute()`
3. User op settles → UI re-reads state → shows "Contributed ✓"
4. When all members have contributed, the current recipient's UI shows **Claim Payout** → `kye.claimPayout()` → USDC lands in their World wallet
5. Round advances; next recipient's UI updates the next time they open the circle

---

## 7. Security Considerations

- **Nullifier uniqueness enforced on-chain.** The `usedNullifiers` mapping in `Kye.sol` is the single source of truth. The Developer Portal `/v4/verify` check confirms the proof is cryptographically valid; the contract prevents the replay.
- **RP signing key never leaves the server.** Frontend always requests signatures via `/rp-signature`.
- **SIWE nonce is server-generated** inside the signer service, returned to the client, and verified using `verifySiweMessage` from `@worldcoin/minikit-js`. Nonce is ≥8 alphanumeric characters per spec.
- **Permit2 approvals use `expiration = 0`** (consumed same-tx) per the Send Transaction docs — no dangling allowances.
- **Contract is ownerless and immutable.** No upgrade vector, no admin keys, no rug.
- **Contract allowlisting.** `KyeFactory`, each deployed `Kye` instance, and USDC must be registered under **Developer Portal → Mini App → Permissions** to avoid the `invalid_contract` error code.
- **Simulation-before-submit.** MiniKit runs `eth_call` simulation before submitting user ops, surfacing `simulation_failed` early instead of wasting a user op.

---

## 8. Reading State Without a Database

For every screen, the exact viem calls used:

| Screen | Call |
|---|---|
| Home (my circles) | `factory.getCirclesForMember(walletAddress)` → returns `address[]` |
| Circle dashboard header | `kye.getCircleSummary()` → returns `{ size, contributionAmount, roundDuration, currentRound, state }` |
| Member list | `kye.getMembers()` → returns `address[]` → per-address: `MiniKit.getUserByAddress` |
| Round status | `kye.getRoundStatus()` → returns `{ recipient, missing, roundEndsAt }` |
| Live updates | `publicClient.watchContractEvent({ address, abi, eventName: 'Contributed' \| 'PaidOut' \| 'RoundAdvanced', onLogs: ... })` |

The UI is reactive to chain state. No cache invalidation problems, no sync bugs.

---

## 9. Is It Working? — Acceptance Checklist

Binary, demonstrable yes/no.

### Setup

- [ ] Mini App registered in Developer Portal; `app_id`, `rp_id`, `signing_key` captured
- [ ] Action `join-circle` registered in the portal
- [ ] `KyeFactory`, at least one deployed `Kye`, and USDC allowlisted under **Permissions**
- [ ] `RP_SIGNING_KEY` set as a server-side env var only — never exposed via `VITE_*`
- [ ] World Chain RPC (chainId 480) reachable from client and server

### Contracts

- [ ] `forge test` green across all written tests
- [ ] `join` reverts when the same nullifier is reused for the same circle
- [ ] `join` reverts when the circle is full
- [ ] `contribute` pulls USDC via `permit2.transferFrom` (World App pre-approves Permit2 at the token level)
- [ ] `claimPayout` reverts unless caller is the current recipient AND all members have contributed this round
- [ ] `claimPayout` advances `currentRound` and emits `RoundAdvanced`
- [ ] Final round transitions state to `Completed`
- [ ] Factory + at least one Kye deployed and verified on the World Chain block explorer

### Authentication

- [ ] Signer service returns a ≥8-char alphanumeric nonce on request
- [ ] `walletAuth` opens the SIWE drawer inside World App
- [ ] `verifySiweMessage` returns `{ isValid: true }` for a valid signature
- [ ] `MiniKit.walletAddress` populated after sign-in
- [ ] Invalid or expired nonce is rejected

### World ID (Join Flow)

- [ ] IDKit sheet opens from inside World App when joining a circle
- [ ] `action` on the proof request is `join-circle`
- [ ] `signal` on the proof request equals the target `circleId`
- [ ] `/verify-proof` forwards the payload unmodified to `https://developer.world.org/api/v4/verify/{rp_id}`
- [ ] Valid proof → `kye.join(proof)` succeeds on-chain
- [ ] Second join attempt with the same human (same nullifier) reverts at the contract level

### Transactions (Permit2 + MiniKit)

- [ ] `sendTransaction` for `contribute` bundles `permit2.approve(token, spender, amount, 0)` and `kye.contribute()` in one call
- [ ] `userOpHash` returned, then resolved to final `transaction_hash` via `useUserOperationReceipt`
- [ ] No `invalid_contract` errors → allowlisting correct
- [ ] `permit2.approve` uses `expiration = 0`

### Chain Reads

- [ ] Home screen reads circles via `factory.getCirclesForMember` with no fallback/cache
- [ ] Circle dashboard renders entirely from `getCircleSummary`, `getMembers`, `getRoundStatus`
- [ ] `watchContractEvent` updates the dashboard live when any member contributes or claims

### World Chat

- [ ] **Invite** button opens World Chat with a pre-filled message containing the circle invite link via `MiniKit.commandsAsync.chat`
- [ ] **Share** button opens the native share sheet via `MiniKit.commandsAsync.share`
- [ ] `MiniKit.showProfileCard` renders for each member in the member list

### End-to-End Loop

- [ ] Wallet A creates a circle (e.g. 3 seats, 1 USDC per round, short round duration for testing)
- [ ] Wallets B and C receive the invite via World Chat, complete IDKit verification, call `join`
- [ ] Circle transitions to `Active` and all clients reflect the new state
- [ ] All three wallets contribute within the round window
- [ ] Wallet A claims the round-1 payout — balance reflected in their World wallet
- [ ] Round advances to 2, then 3
- [ ] On the final claim, state transitions to `Completed` and the dashboard renders the completed view
