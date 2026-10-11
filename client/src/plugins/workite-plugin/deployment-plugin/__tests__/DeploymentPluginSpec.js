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

import DeploymentPlugin from '../DeploymentPlugin';

const DEPLOYMENT_CONFIG_KEY = 'deployment-tool';
const WORKITE_ENDPOINTS_CONFIG_KEY = 'workiteEndpoints';


describe('<DeploymentPlugin>', () => {

  it('should render', () => {
    createDeploymentPlugin();
  });


  it('should deploy', async () => {

    // given
    const deploySpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ deploySpy });
    const { instance } = createDeploymentPlugin({ workiteAPI });

    // when
    await instance.deploy();

    // then
    expect(deploySpy).to.have.been.calledOnce;
  });


  it('should reuse successful deployment for unchanged open tab', async () => {

    // given
    const deploySpy = sinon.spy();
    const doneSpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ deploySpy });
    const { instance } = createDeploymentPlugin({ workiteAPI });

    await instance.deploy();

    // when
    await instance.deploy({
      isStart: true,
      forceConfiguration: true,
      done: doneSpy
    });

    // then
    expect(deploySpy).to.have.been.calledOnce;
    expect(doneSpy).to.have.been.calledWith({
      deploymentResult: {
        success: true,
        response: {
          distributionKey: '42'
        }
      },
      endpoint: deploySpy.firstCall.args[0].endpoint
    });
  });


  it('should redeploy if open tab has unsaved changes', async () => {

    // given
    const deploySpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ deploySpy });
    const activeTab = createTab();
    let saveCount = 0;

    const triggerAction = (action) => {
      if (action !== 'save-tab') {
        return;
      }

      saveCount++;

      if (saveCount === 2) {
        activeTab.file = {
          ...activeTab.file,
          contents: '<changed />',
          lastModified: 2
        };
      }

      return activeTab;
    };

    const { instance } = createDeploymentPlugin({
      activeTab,
      triggerAction,
      workiteAPI
    });

    await instance.deploy();

    // when
    await instance.deploy({ isStart: true, forceConfiguration: true });

    // then
    expect(deploySpy).to.have.been.calledTwice;
  });


  it('should redeploy if tab was saved since successful deployment', async () => {

    // given
    const deploySpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ deploySpy });
    const activeTab = createTab();
    const { instance } = createDeploymentPlugin({ activeTab, workiteAPI });

    await instance.deploy();

    activeTab.file = {
      ...activeTab.file,
      contents: '<saved change />',
      lastModified: 2
    };

    // when
    await instance.deploy({ isStart: true, forceConfiguration: true });

    // then
    expect(deploySpy).to.have.been.calledTwice;
  });


  it('should not cache failed deployment', async () => {

    // given
    const deploySpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({
      deploySpy,
      deploymentResult: {
        success: false,
        response: {}
      }
    });
    const { instance } = createDeploymentPlugin({ workiteAPI });

    await instance.deploy({ isStart: true, forceConfiguration: true });

    // when
    await instance.deploy({ isStart: true, forceConfiguration: true });

    // then
    expect(deploySpy).to.have.been.calledTwice;
  });


  it('should not reuse deployment from another open tab', async () => {

    // given
    const deploySpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ deploySpy });
    const firstTab = createTab();
    const secondTab = createTab({
      id: 43,
      file: {
        name: 'second.bar',
        contents: '',
        path: '/tmp/second.bar'
      }
    });
    const { instance } = createDeploymentPlugin({ activeTab: firstTab, workiteAPI });

    await instance.deployTab(firstTab, {});

    // when
    await instance.deployTab(secondTab, {
      isStart: true,
      forceConfiguration: true
    });

    // then
    expect(deploySpy).to.have.been.calledTwice;
  });


  it('should save tab before deploy', async () => {

    // given
    const config = { set: sinon.spy() };
    const { instance } = createDeploymentPlugin({ config });

    // when
    await instance.deploy();

    // then
    expect(config.set).to.have.been.called;
  });


  describe('ui', () => {

    it('should display button if there is active tab', () => {

      // given
      const { wrapper } = createDeploymentPlugin();

      // then
      expect(wrapper.find('Button')).to.have.lengthOf(1);
    });


    it('should NOT display button if there is no active tab', () => {

      // given
      const { wrapper } = createDeploymentPlugin({ activeTab: false });

      // then
      expect(wrapper.find('Button')).to.have.lengthOf(0);
    });
  });


  it('should use stored endpoint configuration', async () => {

    // given
    const deploySpy = sinon.spy();
    const workiteAPI = new MockWorkiteAPI({ deploySpy });
    const storedTabConfiguration = {
      deployment: { name: 'foo' },
      endpointId: 'bar'
    };
    const storedEndpoints = [{ id: storedTabConfiguration.endpointId }];

    const config = {
      get(key, defaultValue) {
        return key === WORKITE_ENDPOINTS_CONFIG_KEY ? storedEndpoints : defaultValue;
      },
      getForFile(_, key) {
        return key === DEPLOYMENT_CONFIG_KEY && storedTabConfiguration;
      }
    };

    const { instance } = createDeploymentPlugin({ workiteAPI, config });

    // when
    await instance.deploy();

    // then
    expect(deploySpy).to.have.been.calledOnce;
    expect(deploySpy.args[0][0].endpoint).to.have.property('id', storedEndpoints[0].id);
  });


  it('should save tab configuration', async () => {

    // given
    const setConfigSpy = sinon.spy();
    const activeTab = createTab();

    const { instance } = createDeploymentPlugin({ activeTab, config: { setForFile: setConfigSpy } });

    // when
    await instance.deploy();

    // then
    expect(setConfigSpy).to.have.been.calledOnce;
    expect(setConfigSpy.args[0][0]).to.eql(activeTab.file);
  });


  it('should save endpoint', async () => {

    // given
    const setEndpointsSpy = sinon.spy();
    const storedTabConfiguration = {
      deployment: { name: 'foo' },
      endpointId: 'bar'
    };
    const storedEndpoints = [
      {
        id: storedTabConfiguration.endpointId,
        contactPoint: 'https://gateway.example.com',
        clusterId: 'cluster-a',
        tenantId: 'tenant-a'
      }
    ];

    const config = {
      set: setEndpointsSpy,
      get(key, defaultValue) {
        return key === WORKITE_ENDPOINTS_CONFIG_KEY ? storedEndpoints : defaultValue;
      },
      getForFile(_, key) {
        return key === DEPLOYMENT_CONFIG_KEY && storedTabConfiguration;
      }
    };

    const { instance } = createDeploymentPlugin({ config });

    // when
    await instance.deploy();

    // then
    expect(setEndpointsSpy).to.have.been.calledOnce;
    const savedEndpoints = setEndpointsSpy.args[0][1];

    expect(savedEndpoints).to.have.lengthOf(1);
    expect(savedEndpoints[0]).to.eql({
      id: storedTabConfiguration.endpointId,
      contactPoint: 'https://gateway.example.com',
      clusterId: 'cluster-a',
      tenantId: 'tenant-a'
    });
  });


  it('should use loopback address for the default endpoint', async () => {

    // given
    const { instance } = createDeploymentPlugin();

    // when
    const config = await instance.getDefaultConfig({}, createTab());

    // then
    expect(config.endpoint.contactPoint).to.eql('127.0.0.1:26500');
  });


  it('should display notification on deployment success', async () => {

    // given
    const displayNotificationSpy = sinon.spy();
    const { instance } = createDeploymentPlugin({
      displayNotification: displayNotificationSpy
    });

    // when
    await instance.deploy();

    // then
    expect(displayNotificationSpy).to.have.been.calledWith(sinon.match({
      type: 'success',
      title: 'Process definition deployed',
      duration: 8000
    }));
    const content = shallow(displayNotificationSpy.firstCall.args[0].content);

    expect(content.text()).to.contain('foo deployed.');
    expect(content.text()).to.contain('Resource distribution key: 42');
  });

  it('should display snake case distribution key', () => {

    // given
    const displayNotificationSpy = sinon.spy();
    const { instance } = createDeploymentPlugin({
      displayNotification: displayNotificationSpy
    });

    // when
    instance.onDeploymentSuccess({ distribution_key: '43' });

    // then
    expect(shallow(displayNotificationSpy.firstCall.args[0].content).text())
      .to.eql('Resource distribution key: 43');
  });


  it('should display notification on deployment failure', async () => {

    // given
    const displayNotificationSpy = sinon.spy();
    const logSpy = sinon.spy();
    const details = 'UNKNOWN_CLUSTER: requested cluster "demo2" is not known';
    const workiteAPI = new MockWorkiteAPI({
      deploymentResult: {
        success: false,
        response: {
          code: 5,
          message: `5 NOT_FOUND: ${ details }`,
          details
        }
      }
    });
    const { instance } = createDeploymentPlugin({
      displayNotification: displayNotificationSpy,
      log: logSpy,
      workiteAPI
    });

    // when
    await instance.deploy();

    // then
    expect(displayNotificationSpy).to.have.been.calledWith({
      type: 'error',
      title: 'Deployment failed',
      content: 'See the log for further details.',
      duration: 10000
    });
    expect(logSpy).to.have.been.calledWith({
      category: 'deploy-error',
      message: details
    });
  });


  it('should report thrown deployment errors and notify the caller', async () => {

    // given
    const error = new Error('IPC failed');
    const displayNotificationSpy = sinon.spy();
    const doneSpy = sinon.spy();
    const logSpy = sinon.spy();
    const workiteAPI = {
      deploy: sinon.stub().rejects(error)
    };
    const { instance } = createDeploymentPlugin({
      displayNotification: displayNotificationSpy,
      log: logSpy,
      workiteAPI
    });

    // when
    const result = await instance.deploy({ done: doneSpy });

    // then
    expect(result.deploymentResult.success).to.be.false;
    expect(doneSpy).to.have.been.calledWith(result);
    expect(displayNotificationSpy).to.have.been.calledWith(sinon.match({
      type: 'error',
      title: 'Deployment failed'
    }));
    expect(logSpy).to.have.been.calledWith({
      category: 'deploy-error',
      message: 'IPC failed'
    });
  });


  it('should allow to deploy via message', done => {

    // given
    const subscribeToMessaging = (_, callback) => {
      callback('deploy', { done: doneCallback });
    };

    // when
    createDeploymentPlugin({ subscribeToMessaging });

    // then
    function doneCallback() {
      done();
    }
  });


  it('should pass deploymentResult=null if tab was not saved', done => {

    // given
    const subscribeToMessaging = (_, callback) => {
      callback('deploy', { done: doneCallback });
    };

    // when
    createDeploymentPlugin({ subscribeToMessaging, triggerAction: noop });

    // then
    function doneCallback(result) {
      let error;

      try {
        expect(result).to.eql({
          deploymentResult: null
        });
      } catch (err) {
        error = err;
      } finally {
        done(error);
      }
    }
  });


  it('should pass deploymentResult=null if config was not provided', done => {

    // given
    const subscribeToMessaging = (_, callback) => {
      callback('deploy', { done: doneCallback });
    };

    // when
    createDeploymentPlugin({ subscribeToMessaging, userAction: 'cancel' });

    // then
    function doneCallback(result) {
      let error;

      try {
        expect(result).to.eql({
          deploymentResult: null
        });
      } catch (err) {
        error = err;
      } finally {
        done(error);
      }
    }
  });


  it('should pass both the deployment result and endpoint config', done => {

    // given
    const deploySpy = sinon.spy();
    const deploymentResult = { success: true, response: {} };
    const workiteAPI = new MockWorkiteAPI({ deploySpy, deploymentResult });
    const subscribeToMessaging = (_, callback) => {
      callback('deploy', { done: doneCallback });
    };

    // when
    createDeploymentPlugin({ subscribeToMessaging, workiteAPI });

    // then
    function doneCallback(result) {
      let error;

      try {
        expect(result).to.eql({
          deploymentResult,
          endpoint: deploySpy.args[0][0].endpoint
        });
      } catch (err) {
        error = err;
      } finally {
        done(error);
      }
    }
  });


  it('should subscribe to messaging when mounted', () => {

    // given
    const subscribeToMessaging = sinon.spy();
    createDeploymentPlugin({ subscribeToMessaging });

    // then
    expect(subscribeToMessaging).to.have.been.calledWith('deploymentPlugin');
  });


  it('should unsubscribe from messaging when unmounted', () => {

    // given
    const unsubscribeFromMessaging = sinon.spy();
    const { wrapper } = createDeploymentPlugin({ unsubscribeFromMessaging });

    // when
    wrapper.unmount();

    // then
    expect(unsubscribeFromMessaging).to.have.been.calledWith('deploymentPlugin');
  });


  it('should not display notification if skipNotificationOnSuccess is true', async () => {

    // given
    const displayNotificationSpy = sinon.spy();
    const { instance } = createDeploymentPlugin({
      displayNotification: displayNotificationSpy
    });

    // when
    await instance.deploy({ skipNotificationOnSuccess: true });

    // then
    expect(displayNotificationSpy).not.to.have.been.called;
  });
});

class TestDeploymentPlugin extends DeploymentPlugin {

  /**
   * @param {object} props
   * @param {'cancel'|'deploy'} [props.userAction='deploy'] user action in configuration modal
   * @param {object} [props.endpoint] overrides for endpoint configuration
   * @param {object} [props.deployment] overrides for deployment configuration
   */
  constructor(props) {
    super(props);
  }

  // closes automatically when modal is opened
  componentDidUpdate(...args) {
    super.componentDidUpdate && super.componentDidUpdate(...args);

    const { modalState } = this.state;
    const {
      userAction,
      endpoint,
      deployment
    } = this.props;

    if (modalState) {
      const action = userAction || 'deploy';

      const config = action !== 'cancel' && {
        endpoint: {
          ...modalState.config.endpoint,
          ...endpoint
        },
        deployment: {
          ...modalState.config.deployment,
          ...deployment
        }
      };

      modalState.onClose(config);
    }
  }
}


function createDeploymentPlugin({
  workiteAPI = new MockWorkiteAPI(),
  activeTab = createTab(),
  ...props
} = {}) {
  const subscribe = (type, callback) => {
    if (type === 'app.activeTabChanged') {
      callback({
        activeTab: activeTab || { type: 'empty', name: 'testName' }
      });
    }
  };

  const config = new Config({
    get: (_, defaultValue) => defaultValue,
    ...props.config
  });

  const wrapper = shallow(<TestDeploymentPlugin
    broadcastMessage={ noop }
    subscribeToMessaging={ noop }
    unsubscribeFromMessaging={ noop }
    triggerAction={ (action, options) => action === 'save-tab' && (
      options && options.tab || activeTab
    ) }
    log={ noop }
    displayNotification={ noop }
    _getGlobal={ key => key === 'workiteAPI' && workiteAPI }
    subscribe={ subscribe }
    { ...props }
    config={ config }
  />);

  const instance = wrapper.instance();

  return { wrapper, instance };
}

function noop() {
  return null;
}

function MockWorkiteAPI({ deploySpy, deploymentResult } = {}) {
  this.deploy = (...args) => {
    if (deploySpy) {
      deploySpy(...args);
    }

    const result = deploymentResult ||
      { success: true, response: { distributionKey: '42' } };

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
