/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

export const MODAL_TITLE = 'Deploy diagram';
export const DEPLOY = 'Deploy';
export const NEXT = 'Next';

export const DEPLOYMENT_NAME = 'Deployment name';
export const CONTACT_POINT = 'Cluster endpoint';
export const CLUSTER_ID = 'Cluster ID';
export const TENANT_ID = 'Tenant ID';
export const DEPLOYMENT_NAME_HINT = 'Default value is the file name.';
export const DEFAULT_CONTACT_POINT = '127.0.0.1:26500';
export const CONTACT_POINT_HINT = `Default value is ${ DEFAULT_CONTACT_POINT }`;

export const MUST_PROVIDE_A_VALUE = 'Must provide a value.';
export const CONTACT_POINT_MUST_NOT_BE_EMPTY = 'Contact point must not be empty.';
export const CLUSTER_ID_MUST_NOT_BE_EMPTY = 'Cluster ID must not be empty.';
export const TENANT_ID_MUST_NOT_BE_EMPTY = 'Tenant ID must not be empty.';

export const ERROR_REASONS = {
  UNKNOWN: 'UNKNOWN',
  CONTACT_POINT_UNAVAILABLE: 'CONTACT_POINT_UNAVAILABLE',
  CLUSTER_UNAVAILABLE: 'CLUSTER_UNAVAILABLE'
};

export const CONNECTION_ERROR_MESSAGES = {
  [ ERROR_REASONS.CONTACT_POINT_UNAVAILABLE ]: 'Should point to a running Workite gateway.',
  [ ERROR_REASONS.CLUSTER_UNAVAILABLE ]: 'Should identify a cluster known by this gateway.',
  [ ERROR_REASONS.UNKNOWN ]: 'Unknown error. Please check Workite gateway status.'
};
