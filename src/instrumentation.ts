export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.OUTAGE_AUTOMATION_ENABLED === "true") {
    const { startOutageMonitor } = await import("./lib/outages/start");
    startOutageMonitor();
  }
}
