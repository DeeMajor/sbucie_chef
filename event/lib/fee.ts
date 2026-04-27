export type FeeSplit = {
  total_cents: number;
  dev_fee_cents: number;
  client_net_cents: number;
  bps: number;
};

const ENV_FALLBACK = 1500; // 15.00%

export function resolveBps(eventBps: number | null | undefined): number {
  if (typeof eventBps === "number" && eventBps >= 0 && eventBps <= 10000) return eventBps;
  const env = Number(process.env.DEV_FEE_BPS);
  if (Number.isFinite(env) && env >= 0 && env <= 10000) return env;
  return ENV_FALLBACK;
}

export function splitFee(totalCents: number, bps: number): FeeSplit {
  const dev = Math.floor((totalCents * bps) / 10000);
  return {
    total_cents: totalCents,
    dev_fee_cents: dev,
    client_net_cents: totalCents - dev,
    bps,
  };
}
