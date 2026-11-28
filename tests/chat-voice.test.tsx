import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialReply, initialState, replyFor } from "../src/lib/support/procedure";
import type { ChatView } from "../src/lib/support/types";
const fake = vi.hoisted(() => ({ events: null as null | { state: (value: string) => void; transcript: (value: string) => void; error: (value: string) => void }, start: vi.fn(), stop: vi.fn(), finish: vi.fn(), speak: vi.fn() }));
vi.mock("../src/lib/voice/client", () => ({ VoiceClient: class {
  constructor(events: typeof fake.events) { fake.events = events; }
  start = fake.start; stop = fake.stop; finish = fake.finish; speak = fake.speak;
} }));
import { Chat } from "../src/components/chat";
const initial: ChatView = { revision: 0, reply: initialReply, messages: [{ id: "intro", role: "assistant", text: initialReply.message, reply: initialReply }] };
const reply = replyFor(initialState(), "wifi");
const next: ChatView = { revision: 1, reply, messages: [...initial.messages, { id: "guest", role: "guest", text: "Wi-Fi failed", channel: "voice" }, { id: "reply", role: "assistant", text: reply.message, reply }] };
beforeEach(() => { vi.clearAllMocks(); });
describe("voice on the existing chat", () => {
  it("sends a reviewed transcript once, speaks the reply and continues by text at the next revision", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json(next)).mockResolvedValueOnce(Response.json({ ...next, revision: 2 }));
    vi.stubGlobal("fetch", fetcher); const user = userEvent.setup(); render(<Chat />);
    await screen.findByText(initialReply.message);
    await user.click(screen.getByRole("button", { name: "Use microphone" }));
    act(() => { fake.events!.state("listening"); fake.events!.transcript("Wi-Fi failed"); });
    expect(screen.getByRole("textbox")).toHaveValue("Wi-Fi failed");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Done speaking" })); expect(fake.finish).toHaveBeenCalledOnce();
    act(() => { fake.events!.state("idle"); });
    await user.dblClick(screen.getByRole("button", { name: "Send" }));
    await screen.findByText(reply.message);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toMatchObject({ message: "Wi-Fi failed", channel: "voice", revision: 0 });
    expect(fake.speak).toHaveBeenCalledWith("reply");
    await user.click(screen.getByRole("button", { name: "Use text" }));
    await user.type(screen.getByRole("textbox"), "Yes{Enter}");
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
    expect(JSON.parse(fetcher.mock.calls[2][1].body)).toMatchObject({ message: "Yes", channel: "text", revision: 1 });
    expect(fake.speak).toHaveBeenCalledOnce();
    expect(screen.getByText("Wi-Fi failed")).toBeVisible();
  });
  it("preserves a draft and transcript when switching to text, closing or failing voice", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(initial)));
    const user = userEvent.setup(); const { rerender } = render(<Chat />);
    await screen.findByText(initialReply.message);
    await user.type(screen.getByRole("textbox"), "Earlier detail.");
    await user.click(screen.getByRole("button", { name: "Use microphone" }));
    act(() => { fake.events!.state("listening"); fake.events!.transcript("No light."); });
    await user.click(screen.getByRole("button", { name: "Use text" }));
    act(() => { fake.events!.state("idle"); fake.events!.error("Voice stopped. You can keep typing."); });
    expect(screen.getByRole("textbox")).toHaveValue("Earlier detail. No light.");
    rerender(<Chat active={false} />); rerender(<Chat active />);
    expect(screen.getByRole("textbox")).toHaveValue("Earlier detail. No light.");
    expect(fetch).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent("Voice stopped");
  });
  it("offers interruption during preparation and playback", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(initial)));
    const user = userEvent.setup(); render(<Chat />); await screen.findByText(initialReply.message);
    for (const state of ["preparing", "speaking"]) {
      act(() => fake.events!.state(state));
      await user.click(screen.getByRole("button", { name: "Stop audio" }));
    }
    expect(fake.stop).toHaveBeenCalledTimes(2);
  });
});
