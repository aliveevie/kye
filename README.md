<div align="center">

# Kye

### Rotating savings circles for verified humans — on World Chain.

*The ancient primitive a billion people already use, finally composable.*

<br/>

[![Watch the demo](https://img.youtube.com/vi/GB0k-mxW9lw/maxresdefault.jpg)](https://youtu.be/GB0k-mxW9lw)

**▶ [Watch the 2-minute demo](https://youtu.be/GB0k-mxW9lw)**

<br/>

![World Chain](https://img.shields.io/badge/World_Chain-Sepolia_(4801)-black?style=for-the-badge)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?style=for-the-badge&logo=solidity)
![Foundry](https://img.shields.io/badge/Foundry-tests_21%2F21-orange?style=for-the-badge)
![Mini App](https://img.shields.io/badge/World_App-Mini_App-00D4FF?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript)
![License](https://img.shields.io/badge/License-MIT-lightgrey?style=for-the-badge)

[Repository](https://github.com/aliveevie/kye) · [Architecture](./architecture.md) · [Slides](./slides-format.md) · [Demo](https://youtu.be/GB0k-mxW9lw)

</div>

---

## What is Kye?

**Kye** is a **World App Mini App** where verified humans form a rotating savings circle, contribute a fixed amount each round, and one member receives the full pot per round — until every member has been paid.

> The name comes from the Korean rotating-savings tradition (**계 / kye**). The same primitive exists globally as **susu · ajo · tanda · chama · hui · arisan** — and a billion people already bank this way. Kye is what happens when you give it **World ID** (one-human-one-seat), **World Chain** (gasless USDC), and **World Chat** (native invites) at the same address.

### The three walls it breaks

| Wall | Without Kye | With Kye |
|---|---|---|
| **Trust** | You can only play with your village. | Anyone Orb-verified is provably a unique human. |
| **Sybil** | One person with five aliases drains the pot. | On-chain `nullifier` mapping makes cloning impossible. |
| **Money movement** | Cash, Venmo, MPesa — none of it composes. | Gasless USDC via Permit2, bundled in one user-op. |

---

## Highlights

- **No owner. No admin. No database.** The smart contract is the product — every member, round, and payout lives on World Chain.
- **One-human-one-seat**, enforced on-chain via a per-circle nullifier map backed by the World ID Router.
- **Gasless contributions** — `Permit2.approve(..., expiration = 0)` + `Kye.contribute()` bundled into a single user operation by MiniKit; no dangling approvals.
- **Ownerless & immutable** — no upgrade vector, no admin keys, no rug surface.
- **Stateless signer service** — two endpoints (`/rp-signature`, `/verify-proof`) + two SIWE helpers. No DB, no session store.
- **Thin client over the chain** — `viem` reads struct-packed view functions; one RPC call per screen; `watchContractEvent` pushes live updates.
- **Tiny, audited-by-eye surface** — ~300 lines of Solidity across `Kye.sol` + `KyeFactory.sol`, with 21 Foundry tests covering join replay, Permit2 pull, claim gating, round advancement, and end-to-end completion.

---

## Live on World Chain Sepolia

| Contract | Address |
|---|---|
| **`KyeFactory`** | [`0x4177bF2196151A05A51f7928988afd3Fe7B6e949`](https://worldchain-sepolia.explorer.alchemy.com/address/0x4177bF2196151A05A51f7928988afd3Fe7B6e949) |
| **Example Kye** (size 2, 1 USDC / round, 5-min rounds) | [`0xd163a27e971E3bE3530d270C9203E46F049Bc032`](https://worldchain-sepolia.explorer.alchemy.com/address/0xd163a27e971E3bE3530d270C9203E46F049Bc032) |
| WorldID Router (Sepolia) | `0x57f928158C3EE7CDad1e4D8642503c4D0201f611` |
| USDC (Sepolia) | `0x66145f38cBAC35Ca6F1Dfb4914dF98F1614aeA88` |
| Permit2 (canonical) | `0x000000000022D473030F116dDEE9F6B43aC78BA3` |

Network: **World Chain Sepolia** · Chain ID **4801** · RPC `https://worldchain-sepolia.g.alchemy.com/public`

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                       WORLD APP (webview)                         │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │  Kye Mini App — Vite + React + MiniKit 2.0               │    │
│  │  • walletAuth (SIWE)        • sendTransaction (Permit2)  │    │
│  │  • IDKit 4.x verify         • chat · share · profile     │    │
│  └────────────────┬────────────────────────┬────────────────┘    │
└───────────────────┼────────────────────────┼─────────────────────┘
                    │ HTTPS                  │ MiniKit bridge
                    ▼                        ▼
        ┌───────────────────────┐   ┌─────────────────────────┐
        │  Stateless signer     │   │  World App native       │
        │  • /rp-signature      │   │  • wallet signing       │
        │  • /verify-proof      │   │  • Permit2 approvals    │
        │  • /nonce             │   │  • IDKit sheet          │
        │  • /complete-siwe     │   │  • SIWE drawer          │
        │  No DB. No sessions.  │   └─────────────────────────┘
        └──────────┬────────────┘
                   │
                   ▼
      ┌──────────────────────────┐      ┌──────────────────────┐
      │  viem public client      │◄────►│ Developer Portal API │
      │  (chain is the database) │      │ /v4/verify/{rp_id}   │
      └──────────┬───────────────┘      └──────────────────────┘
                 │
                 ▼
    ┌──────────────────────────────────────────────────────────┐
    │              WORLD CHAIN (chainId 480 / 4801)             │
    │  KyeFactory.sol  →  deploys  →  Kye.sol (one per circle) │
    │  state: Forming → Active → Completed                     │
    │  external deps: WorldIDRouter · USDC · Permit2           │
    └──────────────────────────────────────────────────────────┘
```

**Design principle — on-chain is the database.** There is no Postgres, no indexer, no notifications service. The contract is the source of truth; the frontend reads it with `viem`; the signer exists only because the RP signing key must not live in the client per the World docs.

See **[architecture.md](./architecture.md)** for the long form: storage layout, event table, per-screen view calls, and the end-to-end acceptance checklist.

---

## Project structure

```
kye/
├── contracts/                    # Foundry — Solidity 0.8.24
│   ├── src/
│   │   ├── Kye.sol               # one circle per instance
│   │   ├── KyeFactory.sol        # deploys + indexes circles
│   │   ├── helpers/ByteHasher.sol
│   │   └── interfaces/           # IWorldID · IPermit2 · IERC20
│   ├── test/
│   │   ├── Kye.t.sol             # 21 passing tests
│   │   └── mocks/                # MockWorldID · MockPermit2 · MockUSDC
│   └── script/Deploy.s.sol
│
├── app/                          # Vite + React 19 + MiniKit 2.0
│   ├── src/
│   │   ├── routes/               # Landing · Home · CreateCircle · JoinCircle · CircleDashboard
│   │   ├── components/           # Button · Header · MemberList · RoundStatus
│   │   ├── hooks/                # useSiwe · useCircle · useMyCircles · useSendTx · useContribute
│   │   ├── lib/                  # env · viem · minikit · idkit · signerApi · format · abi/
│   │   └── store.ts              # zustand (ephemeral UI state only)
│   └── vite.config.ts
│
├── signer/                       # Stateless Node (Express) serverless
│   └── src/
│       ├── server.ts
│       ├── routes.ts             # rp-signature · verify-proof · nonce · complete-siwe
│       ├── nonceStore.ts         # in-memory TTL store
│       └── config.ts
│
├── architecture.md
├── slides-format.md
└── README.md
```

---

## Run it locally

> **TL;DR** — three terminals, each in its own directory. Contracts compile and test standalone; the signer is stateless; the app is a thin client over the chain.

### Prerequisites

| Tool | Minimum | Install |
|---|---|---|
| Node | 20+ | `nvm install 22` |
| pnpm | 9+ | `npm i -g pnpm` |
| Foundry | latest | `curl -L https://foundry.paradigm.xyz \| bash && foundryup` |
| Git | 2.30+ | system |

### Clone

```bash
git clone https://github.com/aliveevie/kye.git
cd kye
```

### 1 · Contracts

```bash
cd contracts

# install forge-std (first time only)
forge install foundry-rs/forge-std

# build + run the full test suite
forge build
forge test -vv

# configure a .env for deploy (copy the example then fill in)
cp .env.example .env
# edit .env:
#   DEPLOYER_PRIVATE_KEY=0x...         (prefix with 0x)
#   WORLDCHAIN_SEPOLIA_RPC_URL=...      (Alchemy or public)
#   APP_ID=app_...                      (from developer.world.org)
#   ACTION_ID=join-circle
#   WORLD_ID_ROUTER=0x57f928158C3EE7CDad1e4D8642503c4D0201f611
#   USDC_ADDRESS=0x66145f38cBAC35Ca6F1Dfb4914dF98F1614aeA88
#   PERMIT2_ADDRESS=0x000000000022D473030F116dDEE9F6B43aC78BA3

# fund the deployer
# → https://www.alchemy.com/faucets/world-chain-sepolia
# → https://thirdweb.com/world-chain-sepolia-testnet

# deploy the factory
source .env && forge script script/Deploy.s.sol:Deploy \
  --rpc-url "$WORLDCHAIN_SEPOLIA_RPC_URL" \
  --broadcast --slow
```

Expected tail output:

```
== Logs ==
  Deploying KyeFactory...
  KyeFactory deployed at: 0x…

ONCHAIN EXECUTION COMPLETE & SUCCESSFUL.
```

### 2 · Signer service

```bash
cd ../signer

pnpm install

# configure
cp .env.example .env
# edit .env:
#   APP_ID=app_...
#   RP_ID=rp_...
#   RP_SIGNING_KEY=0x...      (Developer Portal → Mini App → Credentials)
#   PORT=8787
#   CORS_ORIGIN=http://localhost:5173

pnpm build
pnpm start                    # or: pnpm dev  (watch mode)
```

Quick smoke test:

```bash
curl http://localhost:8787/health
# → {"ok":true}

curl -sX POST http://localhost:8787/nonce
# → {"nonce":"…"}

curl -sX POST -H 'content-type: application/json' \
     -d '{"action":"join-circle"}' \
     http://localhost:8787/rp-signature
# → {"sig":"0x…","nonce":"0x…","created_at":…,"expires_at":…}
```

### 3 · Mini App

```bash
cd ../app

pnpm install

# configure
cp .env.example .env
# edit .env:
#   VITE_APP_ID=app_...
#   VITE_RP_ID=rp_...
#   VITE_ACTION_ID=join-circle
#   VITE_CHAIN_ID=4801
#   VITE_WORLDCHAIN_RPC_URL=https://worldchain-sepolia.g.alchemy.com/public
#   VITE_FACTORY_ADDRESS=0x…   (from the deploy step)
#   VITE_USDC_ADDRESS=0x66145f38cBAC35Ca6F1Dfb4914dF98F1614aeA88
#   VITE_PERMIT2_ADDRESS=0x000000000022D473030F116dDEE9F6B43aC78BA3
#   VITE_SIGNER_BASE_URL=http://localhost:8787

pnpm dev
# → http://localhost:5173
```

> **Important:** MiniKit commands (`walletAuth`, `sendTransaction`, `chat`, `share`, `showProfileCard`) only work **inside the World App webview**. In a regular browser the Mini App renders the landing page with a helpful "open in World App" banner, and IDKit flows fall back to the connector URI.

### 4 · End-to-end inside World App

1. **Developer Portal** — [developer.world.org](https://developer.world.org)
   - Create a Mini App → copy `app_id`, `rp_id`, `signing_key`
   - Register the action `join-circle`
   - Under **Mini App → Permissions**, allowlist:
     - `KyeFactory` (your deploy address)
     - Each deployed `Kye` instance
     - USDC (`0x66145f38cBAC35Ca6F1Dfb4914dF98F1614aeA88`)
2. **Expose your dev server publicly** — `cloudflared tunnel --url http://localhost:5173` (or ngrok)
3. In the Developer Portal, set the Mini App URL to the tunnel URL
4. Open the Mini App from inside World App, tap **Sign in with World**, then create a circle

See the **Acceptance Checklist** in [architecture.md §9](./architecture.md#9-is-it-working--acceptance-checklist) for a binary yes/no verification.

---

## Environment variables

### `contracts/.env`

| Key | Purpose |
|---|---|
| `DEPLOYER_PRIVATE_KEY` | Hex private key (0x-prefixed) |
| `WORLDCHAIN_SEPOLIA_RPC_URL` | Sepolia RPC (Alchemy or public) |
| `WORLD_ID_ROUTER` | `0x57f928158C3EE7CDad1e4D8642503c4D0201f611` on Sepolia |
| `USDC_ADDRESS` | `0x66145f38cBAC35Ca6F1Dfb4914dF98F1614aeA88` on Sepolia |
| `PERMIT2_ADDRESS` | `0x000000000022D473030F116dDEE9F6B43aC78BA3` (canonical) |
| `APP_ID` / `ACTION_ID` | From Developer Portal |

### `signer/.env`

| Key | Purpose |
|---|---|
| `APP_ID` | Developer Portal app id |
| `RP_ID` | Relying-party id |
| `RP_SIGNING_KEY` | **Server-only** — never exposed to the client |
| `PORT` | Default `8787` |
| `CORS_ORIGIN` | `http://localhost:5173` in dev |
| `VERIFY_ENDPOINT` | Default `https://developer.world.org/api/v4/verify` |

### `app/.env`

| Key | Purpose |
|---|---|
| `VITE_APP_ID` · `VITE_RP_ID` · `VITE_ACTION_ID` | Portal identifiers |
| `VITE_CHAIN_ID` | `4801` (Sepolia) or `480` (mainnet) |
| `VITE_WORLDCHAIN_RPC_URL` | Public or Alchemy RPC |
| `VITE_FACTORY_ADDRESS` | Deployed factory |
| `VITE_USDC_ADDRESS` · `VITE_PERMIT2_ADDRESS` | Token + Permit2 |
| `VITE_SIGNER_BASE_URL` | Base URL of the signer service |

---

## Testing

```bash
# contracts — 21 cases, deterministic, no forks required
cd contracts
forge test -vv

# signer — typecheck + build
cd ../signer
pnpm typecheck && pnpm build

# app — typecheck + production build
cd ../app
pnpm typecheck && pnpm build
```

The contract suite covers:

- `join` reverts on replayed nullifier (per-circle replay guard)
- `join` reverts when the circle is already full
- `join` reverts on invalid World ID proof
- `contribute` pulls via `Permit2.transferFrom` (World App pre-approves at token level)
- `contribute` reverts on double-pay, non-member, wrong state
- `claimPayout` reverts unless caller is the current recipient AND all members contributed
- `claimPayout` advances `currentRound` and emits `RoundAdvanced`
- Final round transitions to `Completed` and blocks further contributions
- Same nullifier allowed across **different** circles (per-contract isolation)
- `CircleCreated` event + factory index correctness
- View-helper round-trips (`getCircleSummary`, `getRoundStatus`, `getMembers`, `getMissingContributors`)

---

## Security considerations

- **Nullifier uniqueness** is enforced on-chain in each `Kye` instance. The Developer Portal `/v4/verify` call confirms cryptographic validity; the contract prevents replay.
- **RP signing key never leaves the server.** The frontend requests signatures via `POST /rp-signature`.
- **SIWE nonce** is server-issued (16 random bytes, 5-minute TTL, one-shot) and verified with `verifySiweMessage` from `@worldcoin/minikit-js/siwe`.
- **Permit2 approvals use `expiration = 0`** — consumed in the same transaction per the Send Transaction docs. No dangling allowances.
- **Contracts are ownerless and immutable.** No upgrade vector, no admin keys, no rug.
- **Simulation before submit** — MiniKit runs `eth_call` simulation before every user op, surfacing `simulation_failed` / `invalid_contract` early.
- **Contract allowlisting** (Developer Portal → Mini App → Permissions) must include the factory, each deployed circle, and USDC — otherwise MiniKit returns `invalid_contract`.

---

## Tech stack

**On-chain**
- Solidity `0.8.24` · Foundry `1.2.3` · optimizer 10k runs
- `IWorldID` router (Semaphore groupId = 1 for Orb)
- Permit2 `AllowanceTransfer`
- USDC (6 decimals)

**Frontend**
- Vite `6` · React `19` · TypeScript strict
- `@worldcoin/minikit-js 2.0.3` · `@worldcoin/idkit-core 4.1.2` · `@worldcoin/minikit-react 2.0.3`
- `viem 2.48` for chain reads and calldata encoding
- React Router `6.30` · zustand `5` for ephemeral state
- Tailwind `3.4`

**Backend (signer)**
- Node `20+` · Express `4.22` · TypeScript
- `@worldcoin/idkit-core/signing` for RP signatures
- `@worldcoin/minikit-js/siwe` for SIWE verification
- In-memory nonce store with 5-minute TTL

---

## Roadmap

- **Q3** · Mainnet deploy · Developer Portal listing · first 100 circles
- **Q4** · Late-payment policies (grace windows, soft-slashing) · multi-asset (WLD, DAI)
- **Q1** · Circle discovery (public, invite-only, geo-tagged) · cross-circle reputation signal
- **Q2** · Cross-chain settlement via bridging · remittance corridors

---

## License

MIT — see [LICENSE](./LICENSE).

---

## Credits

Built with [MiniKit](https://docs.world.org/mini-apps), [IDKit](https://docs.world.org/world-id/idkit), and [World Chain](https://docs.world.org/world-chain). The name and design honor the Korean rotating savings tradition (계 / kye) and every global variant — susu, ajo, tanda, chama, hui, arisan.

<div align="center">

**[▶ Watch the demo](https://youtu.be/GB0k-mxW9lw)** · **[View the repo](https://github.com/aliveevie/kye)** · **[Open in World App →](https://world.org/mini-apps)**

<sub>Kye · rotating savings for verified humans · built on World Chain</sub>

</div>
