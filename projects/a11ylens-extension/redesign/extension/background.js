// A11yLens v15.0 — Background Service Worker (Side Panel, Screenshot Capture & File Path Saver)

function configureSidePanelBehavior() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }
}

chrome.runtime.onInstalled.addListener(configureSidePanelBehavior);
chrome.runtime.onStartup.addListener(configureSidePanelBehavior);
configureSidePanelBehavior();

let activePanelPorts = new Set();

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "a11ylens-sidepanel") return;
  activePanelPorts.add(port);

  chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
    if (tabs && tabs[0] && tabs[0].id) {
      chrome.tabs.sendMessage(tabs[0].id, { type: "NATIVE_PANEL_OPENED" }, () => {
        void chrome.runtime.lastError;
      });
    }
  });

  port.onDisconnect.addListener(() => {
    activePanelPorts.delete(port);
    if (activePanelPorts.size === 0) {
      chrome.storage.local.get(["a11ylens_show_pill_on_close", "a11ylens_last_count"], (st) => {
        chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
          if (tabs && tabs[0] && tabs[0].id) {
            chrome.tabs.sendMessage(tabs[0].id, {
              type: "NATIVE_PANEL_CLOSED",
              showPill: st.a11ylens_show_pill_on_close !== false,
              count: typeof st.a11ylens_last_count === "number" ? st.a11ylens_last_count : null
            }, () => {
              void chrome.runtime.lastError;
            });
          }
        });
      });
    }
  });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === "OPEN_NATIVE_SIDEPANEL") {
    if (sender && sender.tab && chrome.sidePanel && chrome.sidePanel.open) {
      const openOpts = sender.tab.windowId
        ? { windowId: sender.tab.windowId }
        : { tabId: sender.tab.id };
      chrome.sidePanel.open(openOpts)
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: String(err) }));
      return true;
    }
    sendResponse({ ok: false, error: "sidePanel.open unavailable" });
    return false;
  }

  if (msg.type === "CAPTURE_TAB_SCREENSHOT") {
    const winId = msg.windowId || (sender && sender.tab ? sender.tab.windowId : null);
    chrome.tabs.captureVisibleTab(winId, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError || !dataUrl) {
        sendResponse({
          ok: false,
          error: chrome.runtime.lastError ? chrome.runtime.lastError.message : "Screenshot failed"
        });
      } else {
        sendResponse({ ok: true, dataUrl });
      }
    });
    return true;
  }

  if (msg.type === "DOWNLOAD_SCREENSHOT") {
    if (!msg.dataUrl || !chrome.downloads || !chrome.downloads.download) {
      sendResponse({ ok: false, error: "Downloads API unavailable" });
      return false;
    }
    const cleanSubPath = String(msg.subPath || "A11yLens_Shots/a11ylens_capture.png")
      .replace(/^Downloads[\\/]+/i, "")
      .replace(/[^a-zA-Z0-9._/-]/g, "_");

    chrome.downloads.download(
      {
        url: msg.dataUrl,
        filename: cleanSubPath,
        conflictAction: "overwrite",
        saveAs: Boolean(msg.saveAs)
      },
      (downloadId) => {
        if (chrome.runtime.lastError || !downloadId) {
          sendResponse({
            ok: false,
            error: chrome.runtime.lastError ? chrome.runtime.lastError.message : "Download failed"
          });
        } else {
          sendResponse({
            ok: true,
            downloadId,
            savedPath: "Downloads/" + cleanSubPath
          });
        }
      }
    );
    return true;
  }

  return false;
});
