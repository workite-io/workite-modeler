/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

/**
* WorkiteAPI for deployment/run instance.
*/
export default class WorkiteAPI {

  constructor(backend) {
    this.backend = backend;
  }

  checkConnectivity(rawEndpoint) {
    const endpoint = this.extractEndpoint({ endpoint: rawEndpoint });

    return this.backend.send('workite:checkConnectivity', { endpoint });
  }

  deploy(parameters) {
    const endpoint = this.extractEndpoint(parameters);

    return this.backend.send('workite:deploy', { ...parameters, endpoint });
  }

  run(parameters) {
    const endpoint = this.extractEndpoint(parameters);

    return this.backend.send('workite:run', { ...parameters, endpoint });
  }

  extractEndpoint(parameters) {
    const {
      contactPoint,
      clusterId,
      tenantId
    } = parameters.endpoint;

    return {
      url: contactPoint || '',
      clusterId,
      tenantId
    };
  }
}
