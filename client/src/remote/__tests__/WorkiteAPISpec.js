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

import WorkiteAPI from '../WorkiteAPI';

describe('WorkiteAPI', function() {

  describe('check connection', () => {

    it('should validate endpoint', () => {

      // given
      const spy = sinon.spy();
      const workiteAPI = new WorkiteAPI({
        send(_, { endpoint }) {
          spy(endpoint);
        }
      });
      const contactPoint = 'contactPoint';
      const clusterId = 'cluster-a';
      const tenantId = 'tenant-a';
      const params = {
        contactPoint,
        clusterId,
        tenantId
      };

      // when
      workiteAPI.checkConnectivity(params);

      // then
      expect(spy).to.have.been.calledWith({
        url: contactPoint,
        clusterId,
        tenantId
      });
    });
  });
});
