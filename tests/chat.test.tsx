import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Chat } from "../src/components/chat";
import { initialReply, initialState, providerFallback, replyFor } from "../src/lib/support/procedure";
import type { ChatView } from "../src/lib/support/types";
import { StrictMode } from "react";

const initial: ChatView = { revision: 0, reply: initialReply, messages: [{ id: "initial", role: "assistant", text: initialReply.message, reply: initialReply }] };
const networkReply = replyFor(initialState(), "wifi");
const nextView: ChatView = {
  revision: 1, reply: networkReply,
  messages: [...initial.messages, { id: "guest", role: "guest", text: "Wi-Fi isn’t working" }, { id: "assistant", role: "assistant", text: networkReply.message, reply: networkReply }],
};
function transport() {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(initial));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("guest chat interactions", () => {
  it("opens a fresh demo conversation from an old case and restores Wi-Fi checks", async () => {
    const user = userEvent.setup();
    const oldReply = replyFor({ ...initialState(), phase: "handover" }, "human");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ ...nextView, reply: oldReply }))
      .mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json(nextView));
    vi.stubGlobal("fetch", fetcher);
    render(<Chat mode="text" />);
    await user.click(await screen.findByText("Demo controls"));
    await user.click(screen.getByRole("button", { name: "New demo conversation" }));
    await user.click(await screen.findByRole("button", { name: "Wi-Fi isn’t working" }));
    expect(await screen.findByRole("button", { name: "Yes" })).toBeEnabled();
    expect(JSON.parse(fetcher.mock.calls[1][1]?.body as string)).toEqual({ action: "new_demo_conversation" });
    expect(JSON.parse(fetcher.mock.calls[2][1]?.body as string)).toMatchObject({ revision: 0, quickReplyId: "wifi" });
  });
  it("introduces Ramu Kaaka once and preserves the chat when its greeting is stopped", async () => {
    const fetcher = transport();
    const { rerender } = render(<Chat mode="text" />);
    expect(await screen.findByText("Hi, we’re Trinity, your stay assistants. What can we help you with?")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Ramu Kaaka" })).toBeVisible();
    expect(screen.getByRole("article", { name: "Trinity" })).toBeVisible();
    rerender(<Chat mode="text" active={false} />);
    expect(document.querySelector(".ramu-bell.is-greeting")).not.toBeInTheDocument();
    rerender(<Chat mode="text" active />);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(screen.getAllByText(initialReply.message)).toHaveLength(1);
  });
  it("keeps the bell still when reopening an urgent conversation", async () => {
    const reply = replyFor(initialState(), "urgent");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ revision: 1, reply, messages: [{ id: "urgent", role: "assistant", text: reply.message, reply }] })));
    render(<Chat mode="text" />);
    expect(await screen.findByText(reply.message)).toBeVisible();
    expect(document.querySelector(".ramu-bell.is-greeting")).not.toBeInTheDocument();
  });
  it("starts a suggested Wi-Fi issue only once under Strict Mode", async () => {
    const fetcher = vi.fn<typeof fetch>(async (_url, options) => Response.json(options?.method === "POST" ? nextView : initial));
    vi.stubGlobal("fetch", fetcher);
    render(<StrictMode><Chat mode="text" startWifi /></StrictMode>);
    expect(await screen.findByText(networkReply.message)).toBeVisible();
    expect(fetcher.mock.calls.filter(([, options]) => options?.method === "POST")).toHaveLength(1);
  });
  it("sends a quick reply once and discloses instructions only on demand", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    let resolve!: (value: Response) => void;
    fetcher.mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    render(<Chat mode="text" />);
    const wifi = await screen.findByRole("button", { name: "Wi-Fi isn’t working" });
    await user.dblClick(wifi);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status")).toHaveTextContent("Finding the next step");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    const sent = JSON.parse(fetcher.mock.calls[1][1]?.body as string);
    expect(sent).toMatchObject({ revision: 0, message: "Wi-Fi isn’t working", quickReplyId: "wifi" });
    resolve(Response.json(nextView));
    const details = await screen.findByText("More details");
    expect(screen.getByText(/Password: WelcomeDemo2026/u)).not.toBeVisible();
    await user.click(details);
    expect(screen.getByText(/Password: WelcomeDemo2026/u)).toBeVisible();
    expect(screen.getByRole("button", { name: "Yes" })).toBeEnabled();
    expect(within(screen.getByRole("log")).getAllByRole("article", { name: "You" })).toHaveLength(1);
  });
  it("prevents empty sends and submits text with Enter", async () => {
    const user = userEvent.setup();
    const fetcher = transport().mockResolvedValueOnce(Response.json(nextView));
    render(<Chat mode="text" />);
    const input = await screen.findByRole("textbox", { name: "Your message" });
    await waitFor(() => expect(input).toBeEnabled());
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await user.type(input, "My internet is down{Enter}");
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetcher.mock.calls[1][1]?.body as string)).toMatchObject({ message: "My internet is down" });
    await waitFor(() => expect(input).toHaveValue(""));
  });
  it("keeps the draft and retries an unconfirmed send with the identical request ID", async () => {
    const user = userEvent.setup();
    const fetcher = transport().mockRejectedValueOnce(new Error("private raw network error")).mockResolvedValueOnce(Response.json(nextView));
    render(<Chat mode="text" />);
    const input = await screen.findByRole("textbox", { name: "Your message" });
    await waitFor(() => expect(input).toBeEnabled());
    await user.type(input, "Wi-Fi failed");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your reply wasn’t confirmed");
    expect(screen.queryByText(/private raw/u)).not.toBeInTheDocument();
    expect(input).toHaveValue("Wi-Fi failed");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(fetcher.mock.calls[1][1]?.body).toBe(fetcher.mock.calls[2][1]?.body);
  });
  it("offers a refresh after a stale session and preserves typed text", async () => {
    const user = userEvent.setup();
    transport().mockResolvedValueOnce(Response.json({ code: "stale" }, { status: 409 })).mockResolvedValueOnce(Response.json(nextView));
    render(<Chat mode="text" />);
    const input = await screen.findByRole("textbox", { name: "Your message" });
    await waitFor(() => expect(input).toBeEnabled());
    await user.type(input, "Wi-Fi failed{Enter}");
    await user.click(await screen.findByRole("button", { name: "Refresh chat" }));
    await waitFor(() => expect(input).toBeEnabled());
    expect(input).toHaveValue("Wi-Fi failed");
  });
  it("handles initialization failure without exposing errors", async () => {
    const user = userEvent.setup();
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("secret")).mockResolvedValueOnce(Response.json(initial));
    vi.stubGlobal("fetch", fetcher);
    render(<Chat mode="text" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Chat couldn’t open");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("button", { name: "Get help" })).toBeEnabled();
  });
  it("shows the safe provider fallback and never claims a support request was sent", async () => {
    const user = userEvent.setup();
    transport().mockResolvedValueOnce(Response.json({ ...nextView, reply: providerFallback, messages: [...initial.messages, { id: "fallback", role: "assistant", text: providerFallback.message, reply: providerFallback }] }));
    render(<Chat mode="text" />);
    await user.click(await screen.findByRole("button", { name: "Wi-Fi isn’t working" }));
    expect(await screen.findByRole("button", { name: "Try again" })).toBeEnabled();
    expect(screen.getByText(/Requests are saved to a demo inbox/u)).toBeVisible();
    expect(screen.queryByText(/API|Gemini|ticket/iu)).not.toBeInTheDocument();
  });
});

it("shows persisted handover status and refreshes a reported fix without resolving it", async () => {
  const user = userEvent.setup();
  const handover = replyFor({ phase: "network", attemptedStepIds: ["network"], outcomes: [] }, "human");
  const view = { revision: 2, reply: handover, messages: [], ticket: { id: "ticket", status: "open", owner: null } };
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(view)).mockResolvedValueOnce(Response.json({ ...view, ticket: { ...view.ticket, status: "awaiting_guest" } }));
  vi.stubGlobal("fetch", fetcher); render(<Chat mode="text" />);
  expect(await screen.findByText("Saved in the demo support inbox. No host has been contacted.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Check update" }));
  expect(await screen.findByText("Demo support reported a fix. Is it working now?")).toBeVisible();
  expect(screen.getByRole("button", { name: "It’s fixed now" })).toBeVisible();
  expect(fetcher.mock.calls[1][1].method).toBeUndefined();
});

it("keeps emergency guidance visible when saving the support request fails", async () => {
  const user = userEvent.setup();
  const fetcher = transport();
  fetcher.mockResolvedValueOnce(Response.json({ code: "unavailable", safetyReply: "Move to a safe place and call 112 if there’s immediate danger." }, { status: 503 }));
  render(<Chat mode="text" />); await screen.findByText(initialReply.message);
  await user.type(screen.getByRole("textbox"), "There are sparks");
  await user.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText(/112.*request wasn’t saved/u)).toBeVisible();
  expect(screen.getByText("Your reply wasn’t confirmed. Please retry.")).toBeVisible();
});

it("refreshes a shared restoration, asks for confirmation, and sends only this guest’s reply", async () => {
  const user = userEvent.setup();
  const handover = replyFor({ phase: "handover", attemptedStepIds: ["network"], outcomes: [] }, "human");
  const incident = { id: "outage", version: 1, status: "investigating", message: "Demo support is investigating a shared Wi-Fi outage affecting your apartment. Your request remains open." };
  const view = { revision: 2, reply: handover, messages: [], ticket: { id: "ticket", status: "open", owner: null, incident } };
  const restored = { ...view, reply: { ...handover, quickReplies: [{ id: "fixed", label: "It’s fixed now" }, { id: "still_broken", label: "Still broken" }] }, ticket: { ...view.ticket, status: "awaiting_guest", incident: { ...incident, version: 2, status: "restored", message: "Demo support reports the shared Wi-Fi service is restored. Is your Wi-Fi working now?" } } };
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(view)).mockResolvedValueOnce(Response.json(restored)).mockResolvedValueOnce(Response.json({ ...restored, ticket: { ...restored.ticket, status: "open" } }));
  vi.stubGlobal("fetch", fetcher); render(<Chat mode="text" />);
  expect(await screen.findByText(incident.message)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Check update" }));
  expect(await screen.findByText(restored.ticket.incident.message)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Still broken" }));
  expect(JSON.parse(fetcher.mock.calls[2][1].body)).toMatchObject({ message: "Still broken", quickReplyId: "still_broken", revision: 2 });
  expect(await screen.findByText("The shared Wi-Fi service was reported restored. Your request remains open.")).toBeVisible();
});

it("distinguishes automatic closure from guest confirmation and offers reopening", async () => {
  const user = userEvent.setup();
  const handover = replyFor({ phase: "handover", attemptedStepIds: ["network"], outcomes: [] }, "human");
  const closed = { revision: 2, reply: { ...handover, quickReplies: [{ id: "still_broken", label: "Problem returned" }] }, messages: [], ticket: { id: "case", status: "auto_closed", owner: null } };
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(closed)).mockResolvedValueOnce(Response.json({ ...closed, ticket: { ...closed.ticket, status: "open" } }));
  vi.stubGlobal("fetch", fetcher); render(<Chat mode="text" />);
  expect(await screen.findByText(/closed automatically after reported service recovery/u)).toBeVisible();
  expect(screen.queryByText(/You confirmed it’s fixed/u)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Problem returned" }));
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toMatchObject({ quickReplyId: "still_broken", revision: 2 });
  expect(await screen.findByText("Saved in the demo support inbox. No host has been contacted.")).toBeVisible();
});
