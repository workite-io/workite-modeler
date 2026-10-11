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

import React from 'react';

import { shallow } from 'enzyme';

import { Config } from '../../../../app/__tests__/mocks';

import StartInstancePlugin from '../StartInstancePlugin';

import StartInstanceModal from '../StartInstanceModal';


describe('<StartInstancePlugin>', () => {

  it('should render', () => {
    createStartInstancePlugin();
  });


  it('should open variables modal after deployment', async () => {

    // given
    const { wrapper, instance } = createStartInstancePlugin();

    // when
    await instance.startInstance();
    wrapper.update();

    // then
    expect(wrapper.find(StartInstanceModal)).to.have.lengthOf(1);
    expect(wrapper.find('Button').hasClass('active')).to.be.true;
  });


  it('should start process instance if deployment was successful', async () => {

    // given
    const runSpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ runSpy });
    const { instance } = createStartInstancePlugin({ workiteAPI });

    // when
    await instance.startInstance();
    await instance.handleStart({ orderId: 123 });

    // then
    expect(runSpy).to.have.been.calledWith({
      processDefinitionKey: '42',
      variables: { orderId: 123 },
      endpoint: {}
    });
  });


  it('should NOT start process instance if deployment failed', async () => {

    // given
    const runSpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ runSpy });
    const { instance } = createStartInstancePlugin({ deploymentResult: { success: false }, workiteAPI });

    // when
    await instance.startInstance();

    // then
    expect(runSpy).not.to.have.been.called;
    expect(instance.state.modalOpen).to.be.false;
  });


  it('should NOT start process instance if deployment was cancelled', async () => {

    // given
    const runSpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ runSpy });
    const { instance } = createStartInstancePlugin({ deploymentResult: null, workiteAPI });

    // when
    await instance.startInstance();

    // then
    expect(runSpy).not.to.have.been.called;
    expect(instance.state.modalOpen).to.be.false;
  });


  it('should invoke Workite API with the deployed definition key', async () => {

    // given
    const processDefinitionKey = '42';
    const deploymentResult = {
      success: true, response: { distributionKey: processDefinitionKey }
    };
    const endpoint = { contactPoint: 'localhost:26500' };
    const runSpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ runSpy });
    const { instance } = createStartInstancePlugin({
      deploymentEndpoint: endpoint,
      deploymentResult,
      workiteAPI
    });

    // when
    await instance.startInstance();
    await instance.handleStart({});

    // then
    expect(runSpy).to.have.been.calledWith({
      processDefinitionKey,
      variables: {},
      endpoint
    });
  });


  it('should display notification and log details if starting fails', async () => {

    // given
    const displayNotification = sinon.spy();
    const log = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({
      runResult: {
        success: false,
        response: {
          details: 'Process definition not found'
        }
      }
    });
    const { instance } = createStartInstancePlugin({
      displayNotification,
      log,
      workiteAPI
    });

    // when
    await instance.startInstance();
    await instance.handleStart({});

    // then
    expect(displayNotification).to.have.been.calledWith({
      type: 'error',
      title: 'Starting process instance failed',
      content: 'See the log for further details.',
      duration: 10000
    });
    expect(log).to.have.been.calledWith({
      category: 'run-error',
      message: 'Process definition not found'
    });
    expect(instance.state.starting).to.be.false;
  });


  it('should handle errors thrown while starting', async () => {

    // given
    const displayNotification = sinon.spy();
    const log = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({
      runError: new Error('IPC failed')
    });
    const { instance } = createStartInstancePlugin({
      displayNotification,
      log,
      workiteAPI
    });

    // when
    await instance.startInstance();
    const result = await instance.handleStart({});

    // then
    expect(result.success).to.be.false;
    expect(log).to.have.been.calledWith({
      category: 'run-error',
      message: 'IPC failed'
    });
    expect(instance.state.starting).to.be.false;
  });


  it('should not open variables modal without a process definition key', async () => {

    // given
    const displayNotification = sinon.spy();
    const log = sinon.spy();
    const { instance } = createStartInstancePlugin({
      deploymentResult: {
        success: true,
        response: {}
      },
      displayNotification,
      log
    });

    // when
    await instance.startInstance();

    // then
    expect(instance.state.modalOpen).to.be.false;
    expect(instance.state.starting).to.be.false;
    expect(displayNotification).to.have.been.calledWith(sinon.match({
      type: 'error',
      title: 'Starting process instance failed'
    }));
    expect(log).to.have.been.calledWith({
      category: 'run-error',
      message: 'Deployment did not return a process definition key.'
    });
  });


  it('should display notification after starting process instance', async () => {

    // given
    const displayNotification = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({
      runResult: {
        success: true,
        response: {
          processInstanceKey: '84'
        }
      }
    });
    const { instance } = createStartInstancePlugin({
      displayNotification,
      workiteAPI
    });

    // when
    await instance.startInstance();
    await instance.handleStart({});

    // then
    expect(displayNotification).to.have.been.calledWith(sinon.match({
      type: 'success',
      title: 'Process instance deployed and started successfully',
      duration: 10000
    }));
    const content = shallow(displayNotification.firstCall.args[0].content);

    expect(content.text()).to.contain('Process instance key: 84');
  });
});

function createStartInstancePlugin({
  workiteAPI = new MockWorkiteAPI(),
  activeTab = createTab(),
  deploymentResult = {
    success: true, response: { distributionKey: '42' }
  },
  deploymentEndpoint = {},
  ...props
} = {}) {
  const subscribe = (key, callback) => {
    if (key === 'app.activeTabChanged') {
      callback({
        activeTab: activeTab || { type: 'empty', name: 'testName' }
      });
    }
  };

  const config = new Config({
    get: (_, defaultValue) => defaultValue,
    ...props.config
  });

  const broadcastMessage = (key, body) => {
    if (key === 'deploy') {
      body.done({ deploymentResult, endpoint: deploymentEndpoint });
    }
  };

  const wrapper = shallow(<StartInstancePlugin
    subscribe={ subscribe }
    _getGlobal={ key => key === 'workiteAPI' && workiteAPI }
    displayNotification={ noop }
    log={ noop }
    triggerAction={ key => key === 'save' && activeTab }
    subscribeToMessaging={ noop }
    unsubscribeFromMessaging={ noop }
    broadcastMessage={ broadcastMessage }
    { ...props }
    config={ config }
  />);

  const instance = wrapper.instance();

  return { wrapper, instance };
}

function noop() {
  return null;
}

function MockWorkiteAPI({ runSpy, runResult, runError } = {}) {
  this.run = (...args) => {
    if (runSpy) {
      runSpy(...args);
    }

    if (runError) {
      return Promise.reject(runError);
    }

    const result = runResult ||
      { success: true, response: {} };

    return Promise.resolve(result);
  };
}

function createTab(overrides = {}) {
  return {
    id: 42,
    name: 'foo.bar',
    type: 'bar',
    title: 'unsaved',
    file: {
      name: 'foo.bar',
      contents: '',
      path: null
    },
    ...overrides
  };
}
