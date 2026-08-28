/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

const exec = require('execa').sync;

const del = require('del').sync;

const fs = require('fs');

const path = require('path');

/**
 * Build zip artifact for MacOS since electron-builder breaks zips
 *
 * @param {import('electron-builder').BuildResult} context
 *
 * @return {Promise<any>}
 */
module.exports = async function(context) {

  if (!isBuildingMacDistro(context)) {
    return;
  }

  const {
    artifactPaths,
    configuration,
    outDir
  } = context;

  const {
    productName
  } = configuration;

  const dmgPath = artifactPaths.find(path => /\.dmg$/.test(path));

  if (!dmgPath) {
    return;
  }

  const zipPath = dmgPath.replace(/dmg$/, 'zip');

  const appDir = fs.readdirSync(outDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith('mac'))
    .map(entry => path.join(outDir, entry.name))
    .find(dir => fs.existsSync(path.join(dir, `${productName}.app`)));

  if (!appDir) {
    throw new Error(`could not find packaged ${productName}.app in ${outDir}`);
  }

  const arch = path.basename(appDir).replace(/^mac-?/, '') || 'x64';

  console.log(`  • building     target=ZIP arch=${arch} file=${zipPath}`);

  del(zipPath);

  exec('zip', [ '--symlinks', '-r', zipPath, `${productName}.app` ], { cwd: appDir });

  // TODO: update dist/latest-mac.yml with blockmap information
  // As of `electron-builder@22.1.0`, the `app-builder-bin` blockmap utility
  // modifies the digested ZIP file and thus makes the central record directory broken.

  return [ zipPath ];
};


function isBuildingMacDistro(context) {
  const {
    platformToTargets
  } = context;

  for (const platform of platformToTargets.keys()) {
    if (platform.name === 'mac') {
      return true;
    }
  }

  return false;
}
