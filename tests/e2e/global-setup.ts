import { service } from "./helpers";

/** Start every e2e run with empty rate-limit counters (all test traffic shares one IP). */
export default async function globalSetup() {
  const { error } = await service.from("rate_limits").delete().neq("key", "");
  if (error) throw error;
}
