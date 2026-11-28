import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GuestPortal } from "../src/components/guest-portal";
import { apartment } from "../src/lib/support/apartment";
import { initialReply, initialState, replyFor } from "../src/lib/support/procedure";
import type { ChatView } from "../src/lib/support/types";

const initial: ChatView = { revision: 0, reply: initialReply, messages: [{ id: "initial", role: "assistant", text: initialReply.message, reply: initialReply }] };
function navigation() { return within(screen.getByRole("navigation", { name: "Guest portal" })); }
function transport() {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(initial));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("guest portal", () => {
  it("starts on My stay and opens support only when requested", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    render(<GuestPortal />);
    expect(navigation().getByRole("button", { name: "My stay" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("region", { name: "Your stay" })).toHaveTextContent(apartment.stay.reference);
    expect(screen.queryByRole("textbox", { name: "Your message" })).not.toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Chat with stay support" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Your message" })).toBeEnabled());
    expect(navigation().getByRole("button", { name: "Get help" })).toHaveAttribute("aria-current", "page");
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("discloses the fictional Wi-Fi password and uses the shared apartment guide", async () => {
    const user = userEvent.setup();
    render(<GuestPortal />);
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
    render(<GuestPortal />);
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    const input = await screen.findByRole("textbox", { name: "Your message" });
    await waitFor(() => expect(input).toBeEnabled());
    await user.type(input, "The Wi-Fi is slow");
    await user.click(navigation().getByRole("button", { name: "Apartment guide" }));
    expect(screen.queryByRole("textbox", { name: "Your message" })).not.toBeInTheDocument();
    await user.click(navigation().getByRole("button", { name: "My stay" }));
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    expect(screen.getByRole("textbox", { name: "Your message" })).toHaveValue("The Wi-Fi is slow");
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("finishes an in-flight reply without navigating away or stealing focus", async () => {
    const user = userEvent.setup();
    const fetcher = transport();
    let finish!: (response: Response) => void;
    fetcher.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    render(<GuestPortal />);
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    await user.click(await screen.findByRole("button", { name: "Wi-Fi isn’t working" }));
    await user.click(navigation().getByRole("button", { name: "My stay" }));
    const reply = replyFor(initialState(), "wifi");
    finish(Response.json({ revision: 1, reply, messages: [...initial.messages, { id: "reply", role: "assistant", text: reply.message, reply }] }));
    await waitFor(() => expect(screen.getByText(reply.message)).toBeInTheDocument());
    expect(navigation().getByRole("button", { name: "My stay" })).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Make yourself at home." })).toBeVisible();
    await user.click(navigation().getByRole("button", { name: "Get help" }));
    expect(screen.getByText(reply.message)).toBeVisible();
    expect(screen.getByRole("button", { name: /^Yes$/u })).toBeEnabled();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
