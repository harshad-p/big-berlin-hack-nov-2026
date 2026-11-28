import { GuestPortal } from "../components/guest-portal";

export const dynamic = "force-dynamic";
export default function Home() { return <GuestPortal now={new Date().toISOString()} />; }
