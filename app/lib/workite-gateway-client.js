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

const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const fetch = require('node-fetch');

const DEFAULT_TIMEOUT = 10000;
const PROTO_PATH = path.join(__dirname, '..', 'resources', 'gateway.proto');

module.exports = class WorkiteGatewayClient {
  constructor(options = {}) {
    this.grpc = options.grpc || grpc;
    this.fetch = options.fetch || fetch;
    this.timeout = options.timeout || DEFAULT_TIMEOUT;

    const packageDefinition = (options.protoLoader || protoLoader).loadSync(
      options.protoPath || PROTO_PATH,
      {
        defaults: true,
        enums: String,
        keepCase: false,
        longs: String,
        oneofs: true
      }
    );
    const gatewayPackage = this.grpc.loadPackageDefinition(packageDefinition);

    this.Gateway = gatewayPackage.gateway_protocol.Gateway;
  }

  async checkConnectivity(endpoint) {
    const client = this.getClient(endpoint);

    await new Promise((resolve, reject) => {
      client.waitForReady(
        Date.now() + this.timeout,
        error => error ? reject(error) : resolve()
      );
    });
  }

  async deployResource(endpoint, resource) {
    const client = this.getClient(endpoint);
    const metadata = await this.createMetadata(endpoint);

    return this.invoke(client, 'deployResource', resource, metadata);
  }

  async createProcessInstance(endpoint, request) {
    const client = this.getClient(endpoint);
    const metadata = await this.createMetadata(endpoint);

    return this.invoke(client, 'createProcessInstance', request, metadata);
  }

  getClient(endpoint) {
    const cacheKey = JSON.stringify({
      type: endpoint.type,
      url: endpoint.url
    });

    if (this.client && this.clientCacheKey === cacheKey) {
      return this.client;
    }

    if (this.client) {
      this.client.close();
    }

    const credentials = endpoint.type === 'oauth'
      ? this.grpc.credentials.createSsl()
      : this.grpc.credentials.createInsecure();

    this.client = new this.Gateway(normalizeEndpoint(endpoint.url), credentials);
    this.clientCacheKey = cacheKey;

    return this.client;
  }

  async createMetadata(endpoint) {
    const metadata = new this.grpc.Metadata();

    metadata.set('x-cluster-id', endpoint.clusterId);
    metadata.set('tenant-id', endpoint.tenantId);

    if (endpoint.type === 'oauth') {
      metadata.set('authorization', `Bearer ${ await this.getOAuthToken(endpoint) }`);
    }

    return metadata;
  }

  async getOAuthToken(endpoint) {
    const cacheKey = JSON.stringify({
      audience: endpoint.audience,
      clientId: endpoint.clientId,
      oauthURL: endpoint.oauthURL
    });
    const cachedToken = this.tokenCache;

    if (cachedToken && cachedToken.key === cacheKey && cachedToken.expiresAt > Date.now()) {
      return cachedToken.value;
    }

    const response = await this.fetch(endpoint.oauthURL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        audience: endpoint.audience,
        client_id: endpoint.clientId,
        client_secret: endpoint.clientSecret,
        grant_type: 'client_credentials'
      })
    });

    if (!response.ok) {
      throw new Error(`OAuth token request failed with status ${response.status}`);
    }

    const token = await response.json();

    if (!token.access_token) {
      throw new Error('OAuth token response does not contain access_token');
    }

    this.tokenCache = {
      key: cacheKey,
      value: token.access_token,
      expiresAt: Date.now() + Math.max(0, (token.expires_in || 300) - 30) * 1000
    };

    return token.access_token;
  }

  invoke(client, method, request, metadata) {
    return new Promise((resolve, reject) => {
      client[method](
        request,
        metadata,
        { deadline: Date.now() + this.timeout },
        (error, response) => error ? reject(error) : resolve(response)
      );
    });
  }
};

function normalizeEndpoint(endpoint) {
  return endpoint.replace(/^(?:grpc|https?):\/\//, '').replace(/\/+$/, '');
}
