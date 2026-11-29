import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import OperatorPage from "../src/app/operator/page";
function boardJson(value: unknown) { return Response.json(Array.isArray(value) ? { tickets: value, incidents: [] } : value); }
const created = { at: Date.UTC(2026, 10, 29, 12), actor: "guest", status: "open", owner: null };
const resolved = { ...created, at: created.at + 60_000, status: "resolved" };
const reopened = { ...created, at: created.at + 120_000 };
const ticket = {
  id: "demo-ticket", version: 1, status: "open", owner: null, summary: "Unresolved Wi-Fi issue", guestNeed: "Wi-Fi is broken",
  stayId: "demo-stay", apartmentId: "demo-apartment", attemptedStepIds: ["network"], outcomes: [{ stepId: "network", outcome: "no" }],
  messages: [{ id: "guest", role: "guest", channel: "voice", text: "Wi-Fi is broken" }], events: [created],
};
afterEach(() => vi.useRealTimers());
it("keeps conversation context and operator actions available behind disclosures", async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn().mockResolvedValueOnce(boardJson([ticket])).mockResolvedValueOnce(boardJson({})).mockResolvedValueOnce(boardJson([{ ...ticket, version: 2, owner: "Demo operator", status: "in_progress" }]));
  vi.stubGlobal("fetch", fetcher); render(<OperatorPage />);
  await user.type(screen.getByLabelText("Operator token"), "local-secret");
  await user.click(screen.getByRole("button", { name: "Connect support view" }));
  expect(await screen.findByRole("heading", { name: "Wi-Fi is broken" })).toBeVisible();
  expect(screen.queryByLabelText("Operator token")).not.toBeInTheDocument();
  await user.click(screen.getByText("Conversation and attempted fixes")); expect(screen.getByText("Guest (voice):")).toBeVisible();
  await user.click(screen.getByText("Operator controls"));
  await user.type(screen.getByLabelText("Your name"), "Demo operator");
  await user.click(screen.getByRole("button", { name: "Take ownership" }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ id: "demo-ticket", version: 1, owner: "Demo operator", status: "in_progress" });
  expect(await screen.findByRole("status")).toHaveTextContent("In progress");
});
it("automatically shows Created → Resolved → Open again for the same ticket without operator writes", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn().mockResolvedValueOnce(boardJson([ticket])).mockResolvedValueOnce(boardJson([{ ...ticket, status: "resolved", events: [created, resolved] }])).mockResolvedValueOnce(boardJson([{ ...ticket, events: [created, resolved, reopened] }]));
  vi.stubGlobal("fetch", fetcher); const { unmount } = render(<OperatorPage />);
  fireEvent.change(screen.getByLabelText("Operator token"), { target: { value: "local-secret" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Connect support view" })); });
  expect(screen.getByRole("status")).toHaveTextContent("Created");
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(screen.getByRole("status")).toHaveTextContent("Resolved");
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(screen.getByRole("status")).toHaveTextContent("Open again");
  expect(screen.getByRole("list", { name: "Ticket status history" }).textContent).toMatch(/Created.*Resolved.*Open again/u);
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(fetcher.mock.calls.every((call) => !call[1].method)).toBe(true);
  unmount();
  await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
  expect(fetcher).toHaveBeenCalledTimes(3);
});
it("retains the last confirmed status on polling failure and recovers automatically", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn().mockResolvedValueOnce(boardJson([ticket])).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(boardJson([{ ...ticket, status: "resolved", events: [created, resolved] }]));
  vi.stubGlobal("fetch", fetcher); const { unmount } = render(<OperatorPage />);
  fireEvent.change(screen.getByLabelText("Operator token"), { target: { value: "local-secret" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Connect support view" })); });
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(screen.getByRole("alert")).toHaveTextContent("last confirmed status");
  expect(screen.getByRole("status")).toHaveTextContent("Created");
  expect(screen.getByText("Updates interrupted")).toBeVisible();
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument(); expect(screen.getByRole("status")).toHaveTextContent("Resolved");
  unmount();
});
it("pauses polling in hidden tabs and aborts a pending read when unmounted", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn().mockResolvedValueOnce(boardJson([ticket])).mockImplementationOnce(() => new Promise(() => {}));
  vi.stubGlobal("fetch", fetcher); const { unmount } = render(<OperatorPage />);
  fireEvent.change(screen.getByLabelText("Operator token"), { target: { value: "local-secret" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Connect support view" })); });
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(async () => { await vi.advanceTimersByTimeAsync(4000); }); expect(fetcher).toHaveBeenCalledTimes(1);
  visibility.mockReturnValue("visible");
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); }); expect(fetcher).toHaveBeenCalledTimes(2);
  const signal = fetcher.mock.calls[1][1].signal as AbortSignal;
  unmount(); expect(signal.aborted).toBe(true);
});
it("ignores an older poll response after a newer manual refresh", async () => {
  vi.useFakeTimers();
  let finishOldRead!: (response: Response) => void;
  const fetcher = vi.fn().mockResolvedValueOnce(boardJson([ticket]))
    .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishOldRead = resolve; }))
    .mockResolvedValueOnce(boardJson([{ ...ticket, status: "resolved", events: [created, resolved] }]));
  vi.stubGlobal("fetch", fetcher); const { unmount } = render(<OperatorPage />);
  fireEvent.change(screen.getByLabelText("Operator token"), { target: { value: "local-secret" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Connect support view" })); });
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Refresh$/u })); });
  expect(screen.getByRole("status")).toHaveTextContent("Resolved");
  await act(async () => { finishOldRead(boardJson([ticket])); });
  expect(screen.getByRole("status")).toHaveTextContent("Resolved");
  unmount();
});

it("links an affected case and reports restoration using confirmed versions", async () => {
  const user = userEvent.setup();
  const incident = { id: "demo-courtyard-wifi", apartmentId: "demo-apartment-courtyard", status: "investigating", version: 1, updatedAt: 0, receipts: {} };
  const affected = { ...ticket, apartmentId: incident.apartmentId };
  const linked = { ...affected, incidentId: incident.id, version: 2 };
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json({ tickets: [affected], incidents: [incident] }))
    .mockResolvedValueOnce(Response.json(linked))
    .mockResolvedValueOnce(Response.json({ tickets: [linked], incidents: [incident] }))
    .mockResolvedValueOnce(Response.json({ ...incident, status: "restored", version: 2 }))
    .mockResolvedValueOnce(Response.json({ tickets: [{ ...linked, status: "awaiting_guest" }], incidents: [{ ...incident, status: "restored", version: 2 }] }));
  vi.stubGlobal("fetch", fetcher); render(<OperatorPage />);
  await user.type(screen.getByLabelText("Operator token"), "local-secret");
  await user.click(screen.getByRole("button", { name: "Connect support view" }));
  await user.click(await screen.findByRole("button", { name: "Link Wi-Fi outage" }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ action: "associate", id: ticket.id, version: 1, incidentId: incident.id });
  await user.click(screen.getByRole("button", { name: "Report restoration" }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(5));
  expect(JSON.parse(fetcher.mock.calls[3][1].body)).toMatchObject({ action: "incident", id: incident.id, version: 1, status: "restored", eventId: expect.any(String) });
  expect(screen.getByRole("status")).toHaveTextContent("Awaiting guest");
  expect(screen.getByRole("button", { name: "Report outage again" })).toBeVisible();
});

it("shows automatic closure without claiming guest confirmation and hides closed-case actions", async () => {
  const user = userEvent.setup();
  const closed = { ...ticket, status: "auto_closed", events: [created, { ...created, status: "auto_closed", actor: "automation" }] };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ tickets: [closed], incidents: [], automation: { enabled: true, replay: false, checks: { provider: { ok: false, at: created.at, reportKeys: [] } }, assessments: {} } })));
  render(<OperatorPage />); await user.type(screen.getByLabelText("Operator token"), "local-secret");
  await user.click(screen.getByRole("button", { name: "Connect support view" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Automatically closed");
  expect(screen.getByText(/Source unavailable · automatic closure paused/u)).toBeVisible();
  await user.click(screen.getByText("Operator controls"));
  expect(screen.queryByRole("button", { name: "Take ownership" })).not.toBeInTheDocument();
  expect(screen.getByText(/guest confirmation was not received/u)).toBeVisible();
});

it("labels recurrence after automatic closure as Open again", async () => {
  const user = userEvent.setup();
  const reopened = { ...ticket, events: [created, { ...created, actor: "automation", status: "auto_closed" }, { ...created, actor: "guest" }] };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(boardJson([reopened])));
  render(<OperatorPage />); await user.type(screen.getByLabelText("Operator token"), "local-secret");
  await user.click(screen.getByRole("button", { name: "Connect support view" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Open again");
});

it("explains why an unpowered router is not linked and hides the unrelated manual seed in replay mode", async () => {
  const user = userEvent.setup();
  const local = { ...ticket, outcomes: [{ stepId: "power", outcome: "no" }] };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ tickets: [local], incidents: [{ id: "manual-seed", apartmentId: "demo-apartment", status: "investigating" }], automation: { enabled: true, replay: true, fastDemo: true, checks: {}, assessments: {} } })));
  render(<OperatorPage />); await user.type(screen.getByLabelText("Operator token"), "local-secret");
  await user.click(screen.getByRole("button", { name: "Connect support view" }));
  expect(await screen.findByText(/Not linked: The router was reported without power/u)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Report restoration" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Link Wi-Fi outage" })).not.toBeInTheDocument();
});

it("visually groups only tickets sharing the same incident and preserves membership when one closes", async () => {
  vi.useFakeTimers();
  const first = { ...ticket, id: "wifi-one-123", guestNeed: "Internet stopped on my laptop" };
  const second = { ...ticket, id: "wifi-two-456", guestNeed: "No websites load on either device" };
  const separate = { ...ticket, id: "local-fault-789", guestNeed: "The router has no power" };
  const incident = { id: "external:demo:outage", apartmentId: ticket.apartmentId, status: "investigating", version: 1, updatedAt: created.at, receipts: {}, scope: { providerId: "demo-provider", areaId: "demo-area" } };
  const linked = [{ ...first, incidentId: incident.id }, { ...second, incidentId: incident.id }, separate];
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ tickets: [first, second, separate], incidents: [incident] }))
    .mockResolvedValueOnce(Response.json({ tickets: linked, incidents: [incident] }))
    .mockResolvedValueOnce(Response.json({ tickets: [{ ...linked[0], status: "resolved", events: [created, resolved] }, linked[1], separate], incidents: [incident] }));
  vi.stubGlobal("fetch", fetcher); const { unmount } = render(<OperatorPage />);
  fireEvent.change(screen.getByLabelText("Operator token"), { target: { value: "local-secret" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Connect support view" })); });
  expect(within(screen.getByRole("region", { name: "Individual requests" })).getAllByRole("article")).toHaveLength(3);
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  const group = screen.getByRole("region", { name: /^Shared incident INC-/u });
  expect(within(group).getByText("2 linked requests")).toBeVisible();
  expect(within(group).getByText("Requests: wifi-one · wifi-two")).toBeVisible();
  const cards = within(group).getAllByRole("article"); expect(cards).toHaveLength(2);
  expect(within(group).queryByRole("heading", { name: separate.guestNeed })).not.toBeInTheDocument();
  const badges = cards.map((card) => within(card).getByText(/INC-/u).textContent);
  expect(badges[0]).toBe(badges[1]);
  expect(within(screen.getByRole("region", { name: "Individual requests" })).getAllByRole("article")).toHaveLength(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(within(group).getByText("2 linked requests")).toBeVisible();
  expect(within(within(group).getAllByRole("article")[0]).getByRole("status")).toHaveTextContent("Resolved");
  expect(within(within(group).getAllByRole("article")[1]).getByRole("status")).toHaveTextContent("Created");
  expect(fetcher.mock.calls.every((call) => !call[1].method)).toBe(true);
  unmount();
});
