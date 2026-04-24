const required = (key: string): string => {
  const v = process.env[key];
  if (!v || v.length === 0) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return v;
};

export const config = {
  appId: required("APP_ID"),
  rpId: required("RP_ID"),
  rpSigningKey: required("RP_SIGNING_KEY"),
  verifyEndpoint: process.env.VERIFY_ENDPOINT ?? "https://developer.world.org/api/v4/verify",
  port: Number.parseInt(process.env.PORT ?? "8787", 10),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
};
