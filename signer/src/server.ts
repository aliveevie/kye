import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { completeSiwe, nonceHandler, rpSignature, verifyProof } from "./routes.js";

const app = express();
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: "64kb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));
app.post("/rp-signature", rpSignature);
app.post("/verify-proof", verifyProof);
app.post("/nonce", nonceHandler);
app.post("/complete-siwe", completeSiwe);

app.listen(config.port, () => {
  console.log(`[kye-signer] listening on :${config.port}`);
});
