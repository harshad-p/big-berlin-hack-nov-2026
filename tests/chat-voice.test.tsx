import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialReply, initialState, replyFor } from "../src/lib/support/procedure";
import type { ChatView } from "../src/lib/support/types";
const fake = vi.hoisted(() => ({ events: null as null | { state: (value: string) => void; transcript: (value: string) => void; error: (value: string) => void; final: (value: string) => void; warning: (value: string) => void }, start: vi.fn(), stop: vi.fn(), finish: vi.fn(), speak: vi.fn() }));
vi.mock("../src/lib/voice/client", () => ({ VoiceClient: class {
  constructor(events: typeof fake.events) { fake.events = events; }
  start = fake.start; stop = fake.stop; finish = fake.finish; speak = fake.speak;
} }));
import { replyAudio } from "../src/lib/voice/playback";
import { Chat } from "../src/components/chat";
const initial: ChatView = { revision: 0, reply: initialReply, messages: [{ id: "intro", role: "assistant", text: initialReply.message, reply: initialReply }] };
const reply = replyFor(initialState(), "wifi");
const next: ChatView = { revision: 1, reply, messages: [...initial.messages, { id: "guest", role: "guest", text: "Wi-Fi failed", channel: "voice" }, { id: "reply", role: "assistant", text: reply.message, reply }] };
beforeEach(() => {
  vi.clearAllMocks();
  fake.start.mockImplementation(() => fake.events!.state("connecting"));
  fake.stop.mockImplementation(() => fake.events!.state("idle"));
  fake.finish.mockImplementation(() => fake.events!.state("finishing"));
  fake.speak.mockImplementation(() => fake.events!.state("preparing"));
});
function finishTurn(text: string) {
  act(() => { fake.events!.transcript(text); fake.events!.state("idle"); fake.events!.final(text); });
}
describe("persistent communication modes", () => {
  it("speaks a goodbye and stops listening without resolving/resetting the session", async () => {
    const farewell = { kind: "farewell", message: "Take care. I’m here if you need help later.", quickReplies: [], sourceIds: [] };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json({ revision: 1, reply: farewell, messages: [...initial.messages, { id: "bye", role: "assistant", text: farewell.message, reply: farewell }] })));
    const user = userEvent.setup(); render(<Chat />);
    await user.click(await screen.findByRole("button", { name: "Talk to Ramu Kaaka" }));
    finishTurn("okay bye");
    await screen.findByText(farewell.message);
    expect(fake.speak).toHaveBeenCalledWith("bye", "ramu");
    act(() => fake.events!.state("idle"));
    expect(fake.start).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Talk finished");
    act(() => fake.events!.final("late words"));
    expect(fetch).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: "Talk again" }));
    await waitFor(() => expect(fake.start).toHaveBeenCalledTimes(2));
  });
  it("continues listening after output playback fails, without requiring Resume", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json(next)));
    const user = userEvent.setup(); render(<Chat />);
    await user.click(await screen.findByRole("button", { name: "Talk to Ramu Kaaka" }));
    finishTurn("Wi-Fi failed"); await screen.findByText(reply.message);
    act(() => { fake.events!.state("idle"); fake.events!.warning("Sound is unavailable. You can read the reply above."); });
    await waitFor(() => expect(fake.start).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("button", { name: "Resume talking" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enable audio" })).toBeVisible();
    expect(screen.getByText("Voice conversation")).toBeVisible();
  });
  it("offers Chat or Talk initially and never asks again after choosing chat", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(initial)));
    const user = userEvent.setup(); const { rerender } = render(<Chat />);
    await screen.findByText(initialReply.message);
    expect(screen.getByRole("button", { name: "Talk to Ramu Kaaka" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Chat with Ramu Kaaka" }));
    rerender(<Chat active={false} />); rerender(<Chat active />);
    expect(screen.getByText("Chat conversation")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Talk to Ramu Kaaka" })).not.toBeInTheDocument();
    expect(fake.start).not.toHaveBeenCalled();
  });
  it("automatically sends voice turns, speaks replies, and listens again without another mode selection", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json(next));
    vi.stubGlobal("fetch", fetcher); const user = userEvent.setup(); render(<Chat />);
    await screen.findByText(initialReply.message);
    await user.click(screen.getByRole("button", { name: "Talk to Ramu Kaaka" }));
    expect(fake.start).toHaveBeenCalledOnce();
    act(() => fake.events!.state("listening"));
    finishTurn("Wi-Fi failed");
    await screen.findByText(reply.message);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toMatchObject({ message: "Wi-Fi failed", channel: "voice", revision: 0 });
    expect(fake.speak).toHaveBeenCalledWith("reply", "ramu");
    expect(fake.start).toHaveBeenCalledOnce();
    act(() => fake.events!.state("speaking"));
    expect(fake.start).toHaveBeenCalledOnce();
    act(() => fake.events!.state("idle"));
    await waitFor(() => expect(fake.start).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Voice conversation")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Talk to Ramu Kaaka" })).not.toBeInTheDocument();
  });
  it("switches to chat mid-turn, keeps the transcript and stays in chat after text replies and reopening", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json(next));
    vi.stubGlobal("fetch", fetcher); const user = userEvent.setup(); const { rerender } = render(<Chat />);
    await screen.findByText(initialReply.message);
    await user.click(screen.getByRole("button", { name: "Talk to Ramu Kaaka" }));
    act(() => { fake.events!.state("listening"); fake.events!.transcript("Wi-Fi failed"); });
    expect(screen.getByLabelText("Your transcript")).toHaveTextContent("Wi-Fi failed");
    await user.click(screen.getByRole("button", { name: "Switch to chat" }));
    expect(screen.getByRole("textbox")).toHaveValue("Wi-Fi failed");
    act(() => fake.events!.final("late spoken turn"));
    expect(fetcher).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText(reply.message);
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toMatchObject({ message: "Wi-Fi failed", channel: "text" });
    expect(fake.speak).not.toHaveBeenCalled();
    rerender(<Chat active={false} />); rerender(<Chat active />);
    expect(screen.getByText("Chat conversation")).toBeVisible();
    expect(fake.start).toHaveBeenCalledOnce();
  });
  it("keeps voice mode over close/reopen and resumes listening on reopening", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(initial)));
    const user = userEvent.setup(); const { rerender } = render(<Chat />);
    await screen.findByText(initialReply.message);
    await user.click(screen.getByRole("button", { name: "Talk to Ramu Kaaka" }));
    rerender(<Chat active={false} />);
    act(() => fake.events!.final("hidden late turn"));
    expect(fetch).toHaveBeenCalledOnce();
    rerender(<Chat active />);
    await waitFor(() => expect(fake.start).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Voice conversation")).toBeVisible();
  });
  it("pauses on silence or provider errors, avoiding a permission/retry loop while retaining voice mode", async () => {
    const unlock = vi.spyOn(replyAudio, "unlock").mockResolvedValue(true);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(initial)));
    const user = userEvent.setup(); render(<Chat />); await screen.findByText(initialReply.message);
    await user.click(screen.getByRole("button", { name: "Talk to Ramu Kaaka" }));
    finishTurn("");
    expect(screen.getByRole("alert")).toHaveTextContent("I didn’t catch that");
    expect(fake.start).toHaveBeenCalledOnce();
    const unlocksBeforeResume = unlock.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Resume talking" }));
    expect(unlock).toHaveBeenCalledTimes(unlocksBeforeResume + 1);
    expect(fake.start).toHaveBeenCalledTimes(2);
    act(() => { fake.events!.state("idle"); fake.events!.error("Microphone access is off. You can keep typing."); });
    expect(fake.start).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Voice conversation")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Switch to chat" }));
    expect(screen.getByRole("textbox")).toBeEnabled();
  });
  it("stops audio without restarting the microphone until Resume talking", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(initial)));
    const user = userEvent.setup(); render(<Chat />); await screen.findByText(initialReply.message);
    await user.click(screen.getByRole("button", { name: "Talk to Ramu Kaaka" }));
    act(() => fake.events!.state("speaking"));
    await user.click(screen.getByRole("button", { name: "Stop audio" }));
    expect(fake.start).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Resume talking" })).toBeVisible();
    expect(screen.getByText("Voice conversation")).toBeVisible();
  });
});

it("changes the voice without losing a draft or conversation and requires explicit resume", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json(next)));
  const user = userEvent.setup(); const { rerender } = render(<Chat />);
  await user.click(await screen.findByRole("button", { name: "Chat with Ramu Kaaka" }));
  await user.type(screen.getByRole("textbox"), "My Wi-Fi");
  await user.click(screen.getByRole("button", { name: "Choose Stayce" }));
  expect(screen.getByRole("heading", { name: "Stayce" })).toBeVisible();
  expect(screen.getByRole("textbox")).toHaveValue("My Wi-Fi");
  expect(fetch).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: "Switch to voice" }));
  act(() => fake.events!.state("speaking"));
  await user.click(screen.getByRole("button", { name: "Choose Groot" }));
  expect(screen.getByRole("button", { name: "Resume talking" })).toBeVisible();
  rerender(<Chat active={false} />); rerender(<Chat active />);
  expect(screen.getByRole("button", { name: "Choose Groot" })).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByRole("button", { name: "Resume talking" }));
  expect(screen.getByRole("heading", { name: "Groot" })).toBeVisible();
  expect(screen.getByText("Groot speaks in tones. Read the answer below. Safety replies use normal words.")).toBeVisible();
  finishTurn("Wi-Fi failed");
  await screen.findByText(reply.message);
  expect(fake.speak).toHaveBeenCalledWith("reply", "groot");
});

it("replays the approved reply in chat using the selected voice without opening the microphone", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(initial)));
  const unlock = vi.spyOn(replyAudio, "unlock").mockResolvedValue(true);
  const user = userEvent.setup(); render(<Chat />);
  await user.click(await screen.findByRole("button", { name: "Chat with Ramu Kaaka" }));
  await user.click(screen.getByRole("button", { name: "Choose Groot" }));
  await user.click(screen.getByText("Audio controls"));
  await user.click(screen.getByRole("button", { name: "Hear reply" }));
  await waitFor(() => expect(fake.speak).toHaveBeenCalledWith("intro", "groot"));
  expect(unlock).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Hear reply" })).toBeDisabled();
  act(() => fake.events!.state("speaking"));
  expect(screen.getByRole("button", { name: "Hear reply" })).toBeDisabled();
  expect(fake.start).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Chat mode" })).toHaveAttribute("aria-pressed", "true");
  act(() => { fake.events!.state("idle"); fake.events!.warning("Sound is unavailable. You can read the reply above."); });
  expect(screen.getByRole("alert")).toHaveTextContent("Sound is unavailable");
  expect(screen.getByRole("button", { name: "Enable audio" })).toBeVisible();
  unlock.mockRestore();
});

 it("shows live speech once in the conversation and replaces it with the confirmed message", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(initial)).mockResolvedValueOnce(Response.json(next)));
  const user = userEvent.setup(); render(<Chat />);
  await user.click(await screen.findByRole("button", { name: "Talk to Ramu Kaaka" }));
  act(() => { fake.events!.state("listening"); fake.events!.transcript("Wi-Fi failed"); });
  const transcript = screen.getByRole("article", { name: "Your transcript" });
  expect(screen.getByRole("log", { name: "Chat messages" })).toContainElement(transcript);
  expect(transcript).toHaveTextContent("Wi-Fi failed");
  expect(screen.getAllByText("Wi-Fi failed")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Hear reply" })).not.toBeVisible();
  await user.click(screen.getByText("Voice controls"));
  expect(screen.getByRole("button", { name: "Done speaking" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Hear reply" })).toBeVisible();
  finishTurn("Wi-Fi failed");
  await screen.findByText(reply.message);
  expect(screen.queryByRole("article", { name: "Your transcript" })).not.toBeInTheDocument();
  expect(screen.getAllByText("Wi-Fi failed")).toHaveLength(1);
});
