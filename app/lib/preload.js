/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

const {
  contextBridge,
  ipcRenderer
} = require('electron');

const {
  platform
} = process;

const {
  metadata,
  plugins,
  flags
} = ipcRenderer.sendSync('app:get-preload-data');

const listeners = new WeakMap();

function on(event, callback) {
  const listener = (_, ...args) => callback(null, ...args);
  const eventListeners = listeners.get(callback) || new Map();

  eventListeners.set(event, listener);
  listeners.set(callback, eventListeners);

  ipcRenderer.on(event, listener);
}

function off(event, callback) {
  const eventListeners = listeners.get(callback);
  const listener = eventListeners && eventListeners.get(event);

  if (!listener) {
    return;
  }

  ipcRenderer.off(event, listener);
  eventListeners.delete(event);
}

function once(event, callback) {
  ipcRenderer.once(event, (_, ...args) => callback(null, ...args));
}

contextBridge.exposeInMainWorld('getAppPreload', () => ({
  metadata,
  plugins,
  flags,
  ipcRenderer: {
    send: (event, ...args) => ipcRenderer.send(event, ...args),
    on,
    off,
    once
  },
  platform
}));
