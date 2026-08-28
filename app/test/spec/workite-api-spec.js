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

const WorkiteAPI = require('../../lib/workite-api');


describe('WorkiteAPI', function() {

  describe('#checkConnectivity', function() {

    it('should set success=true for correct check', async () => {

      // given
      const wkAPI = mockWK();
      const parameters = {
        endpoint: {
          type: 'selfHosted',
          url: 'https://google.com'
        }
      };

      // when
      const result = await wkAPI.checkConnectivity(parameters);

      // then
      expect(result).to.have.property('success', true);
    });


    it('should set success=false on failure', async () => {

      // given
      const wkAPI = mockWK({
        gateway: {
          checkConnectivity() {
            throw new Error('TEST ERROR.');
          },
          deployResource: noop
        }
      });
      const parameters = {
        endpoint: {
          type: 'selfHosted',
          url: 'https://google.com'
        }
      };

      // when
      const result = await wkAPI.checkConnectivity(parameters);

      // then
      expect(result).to.have.property('success', false);
    });

    // TODO @barmac: add missing tests
    describe.skip('should return correct error reason on failure');
  });

  describe('#run', function() {

    it('should create process instance by definition key', async () => {

      // given
      const createProcessInstance = sinon.stub().resolves({
        processInstanceKey: '84'
      });
      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource: noop,
          createProcessInstance
        }
      });
      const parameters = {
        processDefinitionKey: '42',
        variables: { orderId: 123 },
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      };

      // when
      const result = await wkAPI.run(parameters);

      // then
      expect(result).to.eql({
        success: true,
        response: {
          processInstanceKey: '84'
        }
      });
      expect(createProcessInstance).to.have.been.calledWith(parameters.endpoint, {
        processDefinitionKey: '42',
        bpmnProcessId: '',
        variables: '{"orderId":123}'
      });
    });


    it('should create process instance by BPMN process id', async () => {

      // given
      const createProcessInstance = sinon.stub().resolves({});
      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource: noop,
          createProcessInstance
        }
      });
      const parameters = {
        processId: 'Process_1',
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      };

      // when
      const result = await wkAPI.run(parameters);

      // then
      expect(result).to.have.property('success', true);
      expect(createProcessInstance).to.have.been.calledWith(parameters.endpoint, {
        processDefinitionKey: '0',
        bpmnProcessId: 'Process_1',
        variables: '{}'
      });
    });


    it('should set success=false if creating process instance fails', async () => {

      // given
      const error = new Error('process not found');
      error.code = 5;
      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource: noop,
          createProcessInstance: sinon.stub().rejects(error)
        }
      });

      // when
      const result = await wkAPI.run({
        processDefinitionKey: '42',
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      });

      // then
      expect(result).to.have.property('success', false);
      expect(result.response).to.include({
        message: 'process not found',
        code: 5
      });
    });
  });

  describe('#deploy', function() {


    it('should set success=true for successful deployment', async () => {

      // given
      const wkAPI = mockWK();
      const parameters = {
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      };

      // when
      const result = await wkAPI.deploy(parameters);

      // then
      expect(result).to.exist;
      expect(result).to.have.property('success', true);
      expect(result).to.have.property('response');
    });


    it('should set success=false for failure', async () => {

      // given
      const error = new Error('test');
      error.code = 5;
      error.details = 'UNKNOWN_CLUSTER: requested cluster "demo2" is not known';
      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource() {
            throw error;
          }
        }
      });
      const parameters = {
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      };

      // when
      const result = await wkAPI.deploy(parameters);

      // then
      expect(result).to.exist;
      expect(result).to.have.property('success', false);
      expect(result.response).to.include({
        name: 'Error',
        message: 'test',
        details: 'UNKNOWN_CLUSTER: requested cluster "demo2" is not known',
        code: 5
      });
      expect(result.response.stack).to.be.a('string');
    });


    it('should read file as buffer', async () => {

      // given
      const fs = {
        readFile: sinon.spy(() => ({ contents: Buffer.from('<definitions />') }))
      };
      const wkAPI = mockWK({ fs });
      const parameters = {
        filePath: 'filePath',
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      };

      // when
      await wkAPI.deploy(parameters);

      // then
      expect(fs.readFile).to.have.been.calledOnce;
      expect(fs.readFile.args).to.eql([
        [ parameters.filePath, { encoding: false } ]
      ]);
    });


    it('should suffix deployment name with .bpmn if necessary', async () => {

      // given
      const deployResourceSpy = sinon.spy();

      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource: deployResourceSpy
        }
      });

      // when
      await wkAPI.deploy({
        filePath: 'filePath',
        name: 'not_suffixed',
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      });

      const { args } = deployResourceSpy.getCall(0);

      // then
      expect(args[1].resourceName).to.eql('not_suffixed.bpmn');
      expect(args[1].resourceContent).to.eql('');
      expect(args[1].resourceType).to.eql('BPMN');
    });


    it('should not suffix deployment name with .bpmn if not necessary', async () => {

      // given
      const deployResourceSpy = sinon.spy();

      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource: deployResourceSpy
        }
      });

      // when
      await wkAPI.deploy({
        filePath: 'filePath',
        name: 'suffixed.bpmn',
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      });

      const { args } = deployResourceSpy.getCall(0);

      // then
      expect(args[1].resourceName).to.eql('suffixed.bpmn');
    });


    it('should use file path if deployment name is empty', async () => {

      // given
      const deployResourceSpy = sinon.spy();

      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource: deployResourceSpy
        }
      });

      // when
      await wkAPI.deploy({
        filePath: '/Users/Test/Stuff/Zeebe/process.bpmn',
        name: '',
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      });

      const { args } = deployResourceSpy.getCall(0);

      // then
      expect(args[1].resourceName).to.eql('process.bpmn');
    });


    it('should add bpmn suffix to filename if extension is other than bpmn', async () => {

      // given
      const deployResourceSpy = sinon.spy();

      const wkAPI = mockWK({
        gateway: {
          checkConnectivity: noop,
          deployResource: deployResourceSpy
        }
      });

      // when
      await wkAPI.deploy({
        filePath: '/Users/Test/Stuff/Zeebe/xmlFile.xml',
        name: '',
        endpoint: {
          type: 'selfHosted',
          url: 'testURL'
        }
      });

      const { args } = deployResourceSpy.getCall(0);

      // then
      expect(args[1].resourceName).to.eql('xmlFile.bpmn');
    });
  });


});

function mockWK(parameters = {}) {
  const fs = {
    readFile: () => ({})
  };

  const gateway = parameters.gateway || {
    checkConnectivity: noop,
    deployResource: noop,
    createProcessInstance: noop
  };

  return new WorkiteAPI(parameters.fs || fs, gateway);
}

function noop() {}
