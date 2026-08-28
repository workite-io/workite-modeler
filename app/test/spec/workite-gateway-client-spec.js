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

const sinon = require('sinon');

const WorkiteGatewayClient = require('../../lib/workite-gateway-client');

describe('WorkiteGatewayClient', function() {

  it('should check channel readiness without routing a command', async () => {

    // given
    const { client, calls } = createClient();

    // when
    await client.checkConnectivity({
      type: 'selfHosted',
      url: 'localhost:26500',
      clusterId: 'cluster-a',
      tenantId: 'tenant-a'
    });

    // then
    expect(calls.ready).to.be.true;
    expect(calls.query).not.to.exist;
  });


  it('should deploy BPMN resource with cluster metadata', async () => {

    // given
    const { client, calls } = createClient();
    const endpoint = {
      type: 'selfHosted',
      url: 'grpc://localhost:26500',
      clusterId: 'cluster-a',
      tenantId: 'tenant-a'
    };
    const resource = {
      resourceName: 'process.bpmn',
      resourceContent: '<definitions />',
      resourceType: 'BPMN'
    };

    // when
    const response = await client.deployResource(endpoint, resource);

    // then
    expect(response).to.eql({
      distributionKey: '42'
    });
    expect(calls.url).to.eql('localhost:26500');
    expect(calls.deploy.request).to.eql(resource);
    expect(calls.deploy.metadata.get('x-cluster-id')).to.eql([ 'cluster-a' ]);
    expect(calls.deploy.metadata.get('tenant-id')).to.eql([ 'tenant-a' ]);
  });


  it('should attach OAuth bearer token', async () => {

    // given
    const fetch = sinon.stub().resolves({
      ok: true,
      json: async () => ({
        access_token: 'token',
        expires_in: 300
      })
    });
    const { client, calls } = createClient({ fetch });
    const endpoint = {
      type: 'oauth',
      url: 'https://localhost:26500',
      clusterId: 'cluster-a',
      tenantId: 'tenant-a',
      oauthURL: 'https://auth.example/token',
      audience: 'workite',
      clientId: 'client',
      clientSecret: 'secret'
    };

    // when
    await client.deployResource(endpoint, {
      resourceName: 'process.bpmn',
      resourceContent: '<definitions />',
      resourceType: 'BPMN'
    });

    // then
    expect(calls.credentials).to.eql('ssl');
    expect(calls.deploy.metadata.get('authorization')).to.eql([ 'Bearer token' ]);
    expect(fetch).to.have.been.calledOnce;
  });


  it('should create process instance with cluster metadata', async () => {

    // given
    const { client, calls } = createClient();
    const endpoint = {
      type: 'selfHosted',
      url: 'localhost:26500',
      clusterId: 'cluster-a',
      tenantId: 'tenant-a'
    };
    const request = {
      processDefinitionKey: '42',
      bpmnProcessId: '',
      variables: '{}'
    };

    // when
    const response = await client.createProcessInstance(endpoint, request);

    // then
    expect(response).to.eql({
      processDefinitionKey: '42',
      bpmnProcessId: 'Process_1',
      processInstanceKey: '84',
      version: 1,
      tenantId: 'tenant-a'
    });
    expect(calls.create.request).to.eql(request);
    expect(calls.create.metadata.get('x-cluster-id')).to.eql([ 'cluster-a' ]);
    expect(calls.create.metadata.get('tenant-id')).to.eql([ 'tenant-a' ]);
  });
});

function createClient({
  deployResponse = {
    distributionKey: '42'
  },
  createResponse = {
    processDefinitionKey: '42',
    bpmnProcessId: 'Process_1',
    processInstanceKey: '84',
    version: 1,
    tenantId: 'tenant-a'
  },
  fetch
} = {}) {
  const calls = {};

  class Metadata {
    constructor() {
      this.values = {};
    }

    set(key, value) {
      this.values[key] = [ value ];
    }

    get(key) {
      return this.values[key] || [];
    }
  }

  class Gateway {
    constructor(url, credentials) {
      calls.url = url;
      calls.credentials = credentials;
    }

    waitForReady(deadline, callback) {
      calls.ready = deadline > Date.now();
      callback();
    }

    deployResource(request, metadata, options, callback) {
      calls.deploy = { request, metadata, options };
      callback(null, deployResponse);
    }

    createProcessInstance(request, metadata, options, callback) {
      calls.create = { request, metadata, options };
      callback(null, createResponse);
    }

    queryJob(request, metadata, options, callback) {
      calls.query = { request, metadata, options };
      callback(null, { found: false });
    }

    close() {}
  }

  const grpc = {
    Metadata,
    credentials: {
      createInsecure: () => 'insecure',
      createSsl: () => 'ssl'
    },
    loadPackageDefinition: () => ({
      gateway_protocol: {
        Gateway
      }
    }),
    status: {
      NOT_FOUND: 5
    }
  };
  const protoLoader = {
    loadSync: sinon.stub().returns({})
  };

  return {
    calls,
    client: new WorkiteGatewayClient({
      fetch,
      grpc,
      protoLoader
    })
  };
}
