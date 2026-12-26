const { contextBridge } = require("electron");

// Lets the website know it is running inside the desktop app. No other powers are exposed.
contextBridge.exposeInMainWorld("dragonDesktop", { platform: process.platform });
