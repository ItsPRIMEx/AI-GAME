const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ashenvaleDesktop', {
  setDisplayMode: (mode) => {
    if (mode === 'windowed' || mode === 'borderless' || mode === 'fullscreen') {
      ipcRenderer.send('ashenvale:set-display-mode', mode);
    }
  },
});
