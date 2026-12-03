import { contextBridge } from "electron";
import APISetup from "renderer/lib/gameApi/setup";

contextBridge.exposeInMainWorld("API", APISetup);

export default contextBridge;
