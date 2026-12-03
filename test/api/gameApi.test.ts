import { ipcRenderer, type IpcRendererEvent } from "electron";
import GameAPISetup from "renderer/lib/gameApi/setup";

jest.mock("electron", () => ({
  ipcRenderer: {
    on: jest.fn(),
    once: jest.fn(),
    off: jest.fn(),
    send: jest.fn(),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test("should not expose IPC events to subscribers", () => {
  const listener = jest.fn();

  GameAPISetup.events.debugger.data.subscribe(listener);

  expect(ipcRenderer.on).toHaveBeenCalledWith(
    "debugger:data",
    expect.any(Function),
  );

  const handler = jest.mocked(ipcRenderer.on).mock.calls[0][1];
  const event = { sender: {} } as IpcRendererEvent;
  const packet = { action: "initialized" };

  handler(event, packet);

  expect(listener).toHaveBeenCalledTimes(1);
  expect(listener).toHaveBeenCalledWith(packet);
});

test("should not expose IPC events to once subscribers", () => {
  const listener = jest.fn();

  GameAPISetup.events.debugger.data.once(listener);

  expect(ipcRenderer.once).toHaveBeenCalledWith(
    "debugger:data",
    expect.any(Function),
  );

  const handler = jest.mocked(ipcRenderer.once).mock.calls[0][1];
  const event = { sender: {} } as IpcRendererEvent;
  const packet = { action: "initialized" };

  handler(event, packet);

  expect(listener).toHaveBeenCalledTimes(1);
  expect(listener).toHaveBeenCalledWith(packet);
});

test("should unsubscribe the registered handler", () => {
  const listener = jest.fn();

  const unsubscribe = GameAPISetup.events.debugger.data.subscribe(listener);

  const handler = jest.mocked(ipcRenderer.on).mock.calls[0][1];

  unsubscribe();

  expect(ipcRenderer.off).toHaveBeenCalledWith("debugger:data", handler);
});
