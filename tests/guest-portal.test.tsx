import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GuestPortal } from "../src/components/guest-portal";
import { apartment } from "../src/lib/support/apartment";
import { initialReply, initialState, replyFor } from "../src/lib/support/procedure";
import type { ChatView } from "../src/lib/support/types";

const initial: ChatView = { revision: 0, reply: initialReply, messages: [{ id: "initial", role: "assistant", text: initialReply.message, reply: initialReply }] };
async function chooseChat(user: ReturnType<typeof userEvent.setup>) {
  const picker = screen.queryByRole("group", { name: "Choose how to communicate" });
  if (picker) await user.click(within(picker).getByRole("button", { name: "Chat with Ramu Kaaka" }));
}
function navigation() { return within(screen.getByRole("navigation", { name: "Guest portal" })); }
function transport() {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(initial));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("guest portal", () => {
  it("offers direct Chat and Talk entries and keeps chat mode through reopening", async () => {
    const user = userEvent.setup(); const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    expect(screen.getByRole("button", { name: "Talk to Ramu Kaaka" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Chat with Ramu Kaaka" }));
    expect(await screen.findByText("Chat conversation")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Use microphone" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close chat" }));
    await user.click(screen.getByRole("button", { name: "Ask Ramu Kaaka" }));
    expect(screen.getByText("Chat conversation")).toBeVisible();
    expect(fetcher).toHaveBeenCalledOnce();
  }, 10_000); // Multiple portal renders can exceed 5s on the shared development machine.
  it("hydrates the first-click fallback with chat open and keeps its session across close/reopen", async () => {
    const user = userEvent.setup(); const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" initialChatOpen initialMode="text" />);
    expect(screen.getByRole("dialog", { name: "Ramu Kaaka" })).toBeVisible();
    expect(await screen.findByText(initialReply.message)).toBeVisible();
    await user.type(screen.getByRole("textbox"), "Keep this draft");
    await user.click(screen.getByRole("button", { name: "Close chat" }));
    await user.click(screen.getByRole("button", { name: "Ask Ramu Kaaka" }));
    expect(screen.getByRole("textbox")).toHaveValue("Keep this draft");
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("opens over the current page and closes with Escape or the close button", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    const trigger = navigation().getByRole("button", { name: "Get help" });
    await user.click(trigger);
    expect(screen.getByRole("dialog", { name: "Ramu Kaaka" })).toHaveFocus();
    expect(screen.getByRole("region", { name: "Your stay" })).toBeVisible();
    expect(navigation().getByRole("button", { name: "My stay" })).toHaveAttribute("aria-current", "page");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Ask Ramu Kaaka" }));
    await user.click(screen.getByRole("button", { name: "Close chat" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("automatically welcomes the guest without arrival confirmation or a provider request", () => {
    const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    expect(screen.getByText("You’ve collected your keys. We’re here if you need a hand.")).toBeVisible();
    expect(screen.getByText(/Key collection is simulated/u)).toBeVisible();
    expect(screen.queryByRole("button", { name: /arrived|yes, i’m here/iu })).not.toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("starts Wi-Fi from one suggestion click in a new session", async () => {
    const user = userEvent.setup();
    const reply = replyFor(initialState(), "wifi");
    const fetcher = transport().mockResolvedValueOnce(Response.json({ revision: 1, reply, messages: [...initial.messages, { id: "network", role: "assistant", text: reply.message, reply }] }));
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: /Wi-Fi won’t connect/u }));
    expect(await screen.findByText(reply.message)).toBeVisible();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetcher.mock.calls[1][1]?.body as string)).toMatchObject({ revision: 0, quickReplyId: "wifi", message: "Wi-Fi isn’t working" });
    await user.click(navigation().getByRole("button", { name: "My stay" }));
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: /Wi-Fi won’t connect/u }));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("keeps unsupported suggestions honest without contacting a provider or host", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    await user.click(screen.getByRole("button", { name: /No hot water/u }));
    expect(screen.getByRole("status")).toHaveTextContent("I don’t have approved guidance for this issue.");
    expect(screen.getByRole("status")).toHaveTextContent("no request has been sent");
    expect(fetcher).toHaveBeenCalledOnce(); // Loads the chat, sends no issue to a provider.
    expect(fetcher.mock.calls[0][1]?.method).not.toBe("POST");
    expect(navigation().getByRole("button", { name: "Get help" })).toHaveAttribute("aria-expanded", "true");
  });
  it("shows all topics inside the agent, including topics outside the current stay phase", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    await chooseChat(user);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Your message" })).toBeEnabled());
    const chat = screen.getByRole("region", { name: "Ramu Kaaka chat" });
    await user.click(within(chat).getByText("Help topics", { exact: true }));
    expect(within(chat).getByRole("button", { name: /Checkout instructions/u })).toBeVisible();
    expect(within(chat).getByRole("button", { name: /No hot water/u })).toBeVisible();
    await user.click(within(chat).getByRole("button", { name: /Checkout instructions/u }));
    expect(within(chat).getByRole("status")).toHaveTextContent("no request has been sent");
    expect(within(chat).getByRole("heading", { name: "Checkout instructions" })).toBeVisible();
    expect(within(chat).queryByRole("button", { name: "Wi-Fi isn’t working" })).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledOnce();
    expect(within(chat).getByText("Help topics").closest("details")).not.toHaveAttribute("open");
  });
  it("starts Wi-Fi from the agent topic picker without resetting a draft or active chat", async () => {
    const user = userEvent.setup();
    const reply = replyFor(initialState(), "wifi");
    const fetcher = transport().mockResolvedValueOnce(Response.json({ revision: 1, reply, messages: [...initial.messages, { id: "network", role: "assistant", text: reply.message, reply }] }));
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    await chooseChat(user);
    const input = await screen.findByRole("textbox", { name: "Your message" });
    await waitFor(() => expect(input).toBeEnabled());
    await user.type(input, "Keep this draft");
    await user.click(screen.getByText("Help topics", { exact: true }));
    await user.click(within(screen.getByRole("dialog", { name: "Ramu Kaaka" })).getByRole("button", { name: /Wi-Fi won’t connect/u }));
    expect(input).toHaveValue("Keep this draft");
    expect(fetcher).toHaveBeenCalledOnce();
    await user.clear(input);
    await user.click(screen.getByText("Help topics", { exact: true }));
    await user.click(within(screen.getByRole("dialog", { name: "Ramu Kaaka" })).getByRole("button", { name: /Wi-Fi won’t connect/u }));
    expect(await screen.findByText(reply.message)).toBeVisible();
    expect(fetcher).toHaveBeenCalledTimes(2);
    await user.click(screen.getByText("Help topics", { exact: true }));
    await user.click(within(screen.getByRole("dialog", { name: "Ramu Kaaka" })).getByRole("button", { name: /Wi-Fi won’t connect/u }));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("resumes a previously saved chat instead of starting another Wi-Fi procedure", async () => {
    const user = userEvent.setup();
    const reply = replyFor({ ...initialState(), phase: "network" }, "no");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ revision: 2, reply, messages: [{ id: "power", role: "assistant", text: reply.message, reply }] }));
    vi.stubGlobal("fetch", fetcher);
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: /Wi-Fi won’t connect/u }));
    expect(await screen.findByText(reply.message)).toBeVisible();
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("starts on My stay and opens support only when requested", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    expect(navigation().getByRole("button", { name: "My stay" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("region", { name: "Your stay" })).toHaveTextContent(apartment.stay.reference);
    expect(screen.queryByRole("textbox", { name: "Your message" })).not.toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Chat with Ramu Kaaka" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Your message" })).toBeEnabled());
    expect(navigation().getByRole("button", { name: "Get help" })).toHaveAttribute("aria-expanded", "true");
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("discloses the fictional Wi-Fi password and uses the shared apartment guide", async () => {
    const user = userEvent.setup();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    expect(screen.queryByText(apartment.wifi.password)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByText(apartment.wifi.password)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(screen.queryByText(apartment.wifi.password)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open apartment guide" }));
    const guide = screen.getByRole("region", { name: "Apartment instructions" });
    for (const source of Object.values(apartment.sources)) expect(within(guide).getByText(source.text)).not.toBeVisible();
    await user.click(within(guide).getByText("Wi-Fi details", { exact: true }));
    expect(within(guide).getByText(apartment.sources["wifi.network"].text)).toBeVisible();
    expect(navigation().getByRole("button", { name: "Apartment guide" })).toHaveAttribute("aria-current", "page");
  });
  it("preserves an unsent draft and chat session across guide and stay navigation", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    await chooseChat(user);
    const input = await screen.findByRole("textbox", { name: "Your message" });
    await waitFor(() => expect(input).toBeEnabled());
    await user.type(input, "The Wi-Fi is slow");
    await user.click(navigation().getByRole("button", { name: "Apartment guide" }));
    expect(screen.getByRole("textbox", { name: "Your message" })).toHaveValue("The Wi-Fi is slow");
    await user.click(screen.getByRole("button", { name: "Close chat" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(navigation().getByRole("button", { name: "My stay" }));
    await user.click(screen.getByRole("button", { name: /No hot water/u }));
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    await chooseChat(user);
    expect(screen.getByRole("textbox", { name: "Your message" })).toHaveValue("The Wi-Fi is slow");
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("finishes an in-flight reply without navigating away or stealing focus", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    let finish!: (response: Response) => void;
    fetcher.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    render(<GuestPortal now="2026-11-28T12:00:00Z" />);
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    await chooseChat(user);
    await user.click(await screen.findByRole("button", { name: "Wi-Fi isn’t working" }));
    await user.click(navigation().getByRole("button", { name: "My stay" }));
    const reply = replyFor(initialState(), "wifi");
    finish(Response.json({ revision: 1, reply, messages: [...initial.messages, { id: "reply", role: "assistant", text: reply.message, reply }] }));
    await waitFor(() => expect(screen.getByText(reply.message)).toBeInTheDocument());
    expect(navigation().getByRole("button", { name: "My stay" })).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Welcome to your stay." })).toBeVisible();
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    await chooseChat(user);
    expect(screen.getByText(reply.message)).toBeVisible();
    expect(screen.getByRole("button", { name: /^Yes$/u })).toBeEnabled();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
