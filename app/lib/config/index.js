/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

const path = require('path');

const DefaultProvider = require('./providers/DefaultProvider');

/**
 * Configuration functionality. Gets/sets config from/to <userPath>/config.json by default.
 */
class Config {
  constructor(options) {
    const {
      userPath
    } = options;

    this._defaultProvider = new DefaultProvider(path.join(userPath, 'config.json'));
  }

  get(key, ...args) {
    return this._defaultProvider.get(key, ...args);
  }

  set(key, value, ...args) {
    return this._defaultProvider.set(key, value, ...args);
  }
}

module.exports = Config;
