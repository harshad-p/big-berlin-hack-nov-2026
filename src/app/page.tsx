import { GuestPortal } from "../components/guest-portal";

export const dynamic = "force-dynamic";
export default async function Home({ searchParams }: {
  searchParams: Promise<{ help?: string | string[] }>;
}) {
  const query = await searchParams;
  return <GuestPortal now={new Date().toISOString()} initialChatOpen={query.help === "open"} />;
}
