/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

/* global sinon */

import DeploymentPluginValidator from '../DeploymentPluginValidator';

import {
  CONTACT_POINT_MUST_NOT_BE_EMPTY,
  CLUSTER_ID_MUST_NOT_BE_EMPTY,
  TENANT_ID_MUST_NOT_BE_EMPTY
} from '../DeploymentPluginConstants';


describe('<DeploymentPluginValidator>', () => {

  describe('Basic validation', () => {

    const validator = new DeploymentPluginValidator(null);

    it('should validate Workite gateway endpoint', () => {

      // given
      const nonValidWorkiteContactPoint = '';
      const validWorkiteContactPoint = 'validWorkiteContactPoint';

      // then
      expect(validator.validateWorkiteContactPoint(nonValidWorkiteContactPoint)).to.eql(CONTACT_POINT_MUST_NOT_BE_EMPTY);
      expect(validator.validateWorkiteContactPoint(validWorkiteContactPoint)).to.not.exist;
    });


    it('should validate cluster id', () => {

      // then
      expect(validator.validateClusterId('')).to.eql(CLUSTER_ID_MUST_NOT_BE_EMPTY);
      expect(validator.validateClusterId('cluster-a')).to.not.exist;
    });

    it('should validate tenant id', () => {

      // then
      expect(validator.validateTenantId('')).to.eql(TENANT_ID_MUST_NOT_BE_EMPTY);
      expect(validator.validateTenantId('tenant-a')).to.not.exist;
    });


    it('should validate config', () => {

      // given
      const config = {
        deployment: {
          name: 'name'
        },
        endpoint: {
          contactPoint: 'https://camunda.com',
          clusterId: 'cluster-a',
          tenantId: 'tenant-a'
        }
      };

      const wrongConfig = {
        deployment: {},
        endpoint: {
          contactPoint: 'https://camunda.com',
          clusterId: 'cluster-a',
          tenantId: 'tenant-a'
        }
      };

      // then
      expect(Object.keys(validator.validateConfig(config))).to.have.lengthOf(0);
      expect(Object.keys(validator.validateConfig(wrongConfig))).to.have.lengthOf(1);
    });
  });


  describe('<ConnectionChecker>', () => {

    it('should be created', () => {

      // given
      const connectionChecker = createConnectionChecker();

      // then
      expect(connectionChecker).to.exist;
    });


    describe('#check', () => {

      it('should work', async () => {

        // given
        const connectionChecker = createConnectionChecker();

        // when
        const { connectionResult } = await connectionChecker.check(createEndpoint());

        // then
        expect(connectionResult).to.eql({ success: true, response: {} });
      });


      it('should return last result if endpoint did not change', async () => {

        // given
        const spy = sinon.spy(() => Promise.resolve({ success: true, response: {} }));
        const endpoint = createEndpoint();
        const connectionChecker = createConnectionChecker(spy);

        // when
        await connectionChecker.check(endpoint);
        await connectionChecker.check(endpoint);

        // then
        expect(spy).to.have.been.calledOnce;
      });


      it('should check again if endpoint changed', async () => {

        // given
        const spy = sinon.spy(() => Promise.resolve({ success: true, response: {} }));
        const endpoint = createEndpoint();
        const connectionChecker = createConnectionChecker(spy);

        // when
        await connectionChecker.check(endpoint);
        await connectionChecker.check(createEndpoint({
          contactPoint: 'https://new.example.com'
        }));

        // then
        expect(spy).to.have.been.calledTwice;
      });


      it('should resolve with unknown failure if connection check rejects', async () => {

        // given
        const connectionChecker = createConnectionChecker(
          () => Promise.reject(new Error('IPC failed'))
        );

        // when
        const { connectionResult } = await connectionChecker.check(createEndpoint());

        // then
        expect(connectionResult).to.eql({
          success: false,
          reason: 'UNKNOWN'
        });
      });

    });


    describe('#subscribe', () => {

      it('should work', async () => {

        // given
        const onStart = sinon.spy();
        const onComplete = sinon.spy();
        const connectionChecker = createConnectionChecker();
        connectionChecker.subscribe({ onStart, onComplete });

        // when
        const result = await connectionChecker.check(createEndpoint());

        // then
        expect(onStart).to.have.been.calledOnce;
        expect(onComplete).to.have.been.calledOnce;
        expect(onComplete.args).to.eql([ [ result ] ]);
      });

    });


    describe('#unsubscribe', () => {

      it('should work', async () => {

        // given
        const onStart = sinon.spy();
        const onComplete = sinon.spy();
        const connectionChecker = createConnectionChecker();
        connectionChecker.subscribe({ onStart, onComplete });
        connectionChecker.unsubscribe();

        // when
        await connectionChecker.check(createEndpoint());

        // then
        expect(onStart).not.to.have.been.called;
        expect(onComplete).not.to.have.been.called;
      });

    });

  });
});



// helper
function createConnectionChecker(checkConnectivity, useRealDelays) {
  const workiteAPI = new MockWorkiteAPI(checkConnectivity);
  const validator = new DeploymentPluginValidator(workiteAPI);

  const connectionChecker = validator.createConnectionChecker();

  if (!useRealDelays) {
    connectionChecker.getCheckDelay = () => 0;
  }

  return connectionChecker;
}

function createEndpoint(overrides = {}) {
  return {
    contactPoint: 'https://gateway.example.com',
    clusterId: 'cluster-a',
    tenantId: 'tenant-a',
    ...overrides
  };
}

function MockWorkiteAPI(checkConnectivity) {
  const mockCheck = () => Promise.resolve({ success: true, response: {} });
  this.checkConnectivity = checkConnectivity || mockCheck;
}
