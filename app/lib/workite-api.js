/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

'use strict';

const path = require('path');

const log = require('./log')('app:workite-api');

const { pick } = require('min-dash');

const errorReasons = {
  UNKNOWN: 'UNKNOWN',
  CONTACT_POINT_UNAVAILABLE: 'CONTACT_POINT_UNAVAILABLE',
  UNAUTHORIZED: 'UNAUTHORIZED',
  CLUSTER_UNAVAILABLE: 'CLUSTER_UNAVAILABLE',
  FORBIDDEN: 'FORBIDDEN',
  OAUTH_URL: 'OAUTH_URL'
};

const BPMN_SUFFIX = '.bpmn';

/**
 * @typedef {object} WorkiteClientParameters
 * @property {Endpoint} endpoint
 */

/**
 * @typedef {SelfHostedNoAuthEndpoint|SelfHostedOAuthEndpoint} Endpoint
 */

/**
 * @typedef {object} SelfHostedNoAuthEndpoint
 * @property {'selfHosted'} type
 * @property {string} url
 * @property {string} clusterId
 * @property {string} tenantId
 */

/**
 * @typedef {object} SelfHostedOAuthEndpoint
 * @property {'oauth'} type
 * @property {string} url
 * @property {string} audience
 * @property {string} clientId
 * @property {string} clientSecret
 * @property {string} clusterId
 * @property {string} tenantId
 */


module.exports = class WorkiteAPI {
  constructor(fs, gateway) {
    this.fs = fs;
    this.gateway = gateway;
  }

  /**
   * @public
   * Check connection with given broker/cluster.
   *
   * @param {WorkiteClientParameters} parameters
   * @returns {{ success: boolean, reason?: string }}
   */
  async checkConnectivity(parameters) {

    const {
      endpoint
    } = parameters;

    try {
      await this.gateway.checkConnectivity(endpoint);

      return { success: true };
    } catch (err) {
      log.error('Failed to connect with config (secrets omitted):', withoutSecrets(parameters), err);

      return {
        success: false,
        reason: getErrorReason(err, endpoint)
      };
    }
  }

  /**
   * @public
   * Deploy workflow.
   *
   * @param {WorkiteClientParameters & { name: string, filePath: string }} parameters
   * @returns {{ success: boolean, response: object }}
   */
  async deploy(parameters) {

    const { filePath, name } = parameters;

    const { contents } = this.fs.readFile(filePath, { encoding: false });

    try {
      const resp = await this.gateway.deployResource(parameters.endpoint, {
        resourceName: prepareDeploymentName(name, filePath),
        resourceContent: Buffer.isBuffer(contents) ? contents.toString('utf8') : String(contents || ''),
        resourceType: 'BPMN'
      });

      return {
        success: true,
        response: resp
      };
    } catch (err) {
      log.error('Failed to deploy with config (secrets omitted):', withoutSecrets(parameters), err);

      return {
        success: false,
        response: serializeError(err)
      };
    }
  }

  /**
   * @public
   * Run process instance.
   *
   * @param {WorkiteClientParameters & {
   *   processDefinitionKey?: string,
   *   processId?: string,
   *   variables?: object|string
   * }} parameters
   * @returns {{ success: boolean, response: object }}
   */
  async run(parameters) {
    const {
      endpoint,
      processDefinitionKey,
      processId,
      variables
    } = parameters;

    try {
      const resp = await this.gateway.createProcessInstance(endpoint, {
        processDefinitionKey: processDefinitionKey || '0',
        bpmnProcessId: processDefinitionKey ? '' : processId || '',
        variables: serializeVariables(variables)
      });

      return {
        success: true,
        response: resp
      };
    } catch (err) {
      log.error('Failed to run instance with config (secrets omitted):', withoutSecrets(parameters), err);

      return {
        success: false,
        response: serializeError(err)
      };
    }
  }
};

function serializeVariables(variables) {
  if (typeof variables === 'string') {
    return variables;
  }

  return JSON.stringify(variables || {});
}

function serializeError(error) {
  return {
    name: error.name || 'Error',
    message: error.message || String(error),
    details: error.details || error.message || String(error),
    code: error.code,
    stack: error.stack
  };
}

function getErrorReason(error, parameters) {
  if (error.code === 14) { // grpc unavailable
    return errorReasons.CONTACT_POINT_UNAVAILABLE;
  }

  if (error.code === 5 || error.code === 3) {
    return errorReasons.CLUSTER_UNAVAILABLE;
  }

  if (error.code === 16) {
    return errorReasons.UNAUTHORIZED;
  }

  if (error.code === 7) {
    return errorReasons.FORBIDDEN;
  }

  if (error.message) {
    if (error.message.includes('Unauthorized')) {
      return errorReasons.UNAUTHORIZED;
    }
    if (error.message.includes('Forbidden')) {
      return errorReasons.FORBIDDEN;
    }
    if (error.message.includes('ENOTFOUND') || error.message.includes('Not Found')) {
      if (parameters.type === 'oauth') {
        return errorReasons.OAUTH_URL;
      }

      return errorReasons.CONTACT_POINT_UNAVAILABLE;
    }
    if (error.message.includes('Unsupported protocol') && parameters.type === 'oauth') {
      return errorReasons.OAUTH_URL;
    }
  }
  return errorReasons.UNKNOWN;
}

function withoutSecrets(parameters) {
  const endpoint = pick(parameters.endpoint, [
    'type',
    'url',
    'clusterId',
    'tenantId',
    'clientId',
    'oauthURL'
  ]);

  return { ...parameters, endpoint };
}

// If name is empty, we'll return the file name. If name is not empty
// but does not end with .bpmn, we'll add the suffix.
function prepareDeploymentName(name, filePath) {

  try {

    if (!name || name.length === 0) {

      return path.basename(filePath, path.extname(filePath)) + BPMN_SUFFIX;
    }

    if (!name.endsWith(BPMN_SUFFIX)) {

      return name + BPMN_SUFFIX;
    }

  } catch (err) {

    log.error('Error happened preparing deployment name: ', err);
  }

  return name;
}
