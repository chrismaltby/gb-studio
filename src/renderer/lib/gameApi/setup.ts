import { ipcRenderer, IpcRendererEvent } from "electron";
import type { DebuggerDataPacket } from "shared/lib/debugger/types";

const createSubscribeAPI = <T extends unknown[]>(channel: string) => {
  return {
    subscribe: (listener: (...args: T) => void) => {
      const handler = (_event: IpcRendererEvent, ...args: T) => {
        listener(...args);
      };
      ipcRenderer.on(channel, handler);
      return () => {
        ipcRenderer.off(channel, handler);
      };
    },
    once: (listener: (...args: T) => void) => {
      ipcRenderer.once(channel, (_event: IpcRendererEvent, ...args: T) => {
        listener(...args);
      });
    },
  };
};

const APISetup = {
  platform: process.platform,
  env: "electron",
  debugger: {
    sendToProjectWindow: (data: DebuggerDataPacket) =>
      ipcRenderer.send("debugger:data-receive", data),
  },
  events: {
    debugger: {
      data: createSubscribeAPI<[DebuggerDataPacket]>("debugger:data"),
    },
  },
};

export default APISetup;
