'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const inv = c => (...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('api', {
  desktop: true,
  settings: { get: inv('settings:get'), set: inv('settings:set') },
  songs: { list: inv('songs:list'), save: inv('songs:save'), delete: inv('songs:delete'), saveAs: inv('songs:saveAs') },
  lists: { list: inv('lists:list'), save: inv('lists:save'), delete: inv('lists:delete'), saveAs: inv('lists:saveAs') },
  file: { open: inv('file:open'), read: inv('file:read') },
  import: { files: inv('import:files'), folder: inv('import:folder') },
  backup: { make: inv('backup:make'), restore: inv('backup:restore') },
  dialog: { folder: inv('dialog:folder'), audio: inv('dialog:audio') },
  explorer: { list: inv('explorer:list') },
  search: { run: inv('search:run') },
  export: { run: inv('export:run') },
  shell: { reveal: inv('shell:reveal') },
  win: { fullscreen: inv('win:fullscreen') },
  on: (ch, cb) => { const f = (_e, d) => cb(d); ipcRenderer.on(ch, f); return () => ipcRenderer.removeListener(ch, f); },
});
