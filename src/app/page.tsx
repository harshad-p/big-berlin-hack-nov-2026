import { GuestPortal } from "../components/guest-portal";

export const dynamic = "force-dynamic";
export default async function Home({ searchParams }: {
  searchParams: Promise<{ help?: string | string[] }>;
}) {
  const query = await searchParams;
  const help = typeof query.help === "string" ? query.help : "";
  return <GuestPortal now={new Date().toISOString()} initialChatOpen={["open", "chat", "talk"].includes(help)} initialMode={help === "talk" ? "voice" : help === "chat" ? "text" : null} />;
}
