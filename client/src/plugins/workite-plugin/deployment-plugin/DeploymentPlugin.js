/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

import React, { PureComponent } from 'react';

import pDefer from 'p-defer';

import { Fill } from '../../../app/slot-fill';

import {
  Button,
  Icon
} from '../../../app/primitives';

import {
  generateId
} from '../../../util';

import DeploymentPluginModal from './DeploymentPluginModal';

import DeploymentPluginValidator from './DeploymentPluginValidator';

import KeyboardInteractionTrap from './ui/KeyboardInteractionTrap';

import {
  DEFAULT_CONTACT_POINT
} from './DeploymentPluginConstants';

import * as notificationCss from './DeploymentNotifications.less';

const DEPLOYMENT_CONFIG_KEY = 'deployment-tool';
const WORKITE_ENDPOINTS_CONFIG_KEY = 'workiteEndpoints';

export default class DeploymentPlugin extends PureComponent {

  constructor(props) {
    super(props);

    this.state = {
      activeTab: null,
      modalState: null
    };
    this.deployButtonRef = React.createRef();
    this.deployedTabs = new WeakMap();
    this.validator = new DeploymentPluginValidator(props._getGlobal('workiteAPI'));
    this.connectionChecker = this.validator.createConnectionChecker();
  }

  componentDidMount() {
    this.props.subscribe('app.activeTabChanged', ({ activeTab }) => {
      this.setState({
        activeTab
      });
    });

    this.props.subscribeToMessaging('deploymentPlugin', this.onMessageReceived);
  }

  componentWillUnmount() {
    this.props.unsubscribeFromMessaging('deploymentPlugin');
  }

  async deploy(options = {}) {
    try {
      return await this.deployTab(this.state.activeTab, options);
    } catch (error) {
      const result = {
        deploymentResult: {
          success: false,
          response: error
        }
      };

      if (options.done) {
        options.done(result);
      }

      this.onDeploymentError(error);

      return result;
    }
  }

  async deployTab(tab, options) {

    /**
     * Notify interested parties via optional callback.
     *
     * @param {object} result
     * @param {object|null} result.deploymentResult - null for cancellation
     * @param {object} [result.endpoint]
     */
    function notifyResult(result) {
      const { done } = options;

      return done && done(result);
    }

    // (1) save tab
    const savedTab = await this.saveTab(tab);

    // cancel action if save was cancelled
    if (!savedTab) {
      notifyResult({ deploymentResult: null });

      return;
    }

    // Reuse the successful deployment only while the same open tab still
    // represents the exact file revision that was deployed.
    if (options.isStart) {
      const cachedDeployment = this.getCachedDeployment(savedTab);

      if (cachedDeployment) {
        notifyResult(cachedDeployment);

        return cachedDeployment;
      }
    }

    // (2) retrieve save config
    let config = await this.getSavedConfig(tab);

    // (2.1) open modal if config is incomplete
    const canDeploy = await this.canDeployWithConfig(config, options);

    if (!canDeploy) {
      config = await this.getConfigFromUser(config, savedTab, options);

      // user canceled
      if (!config) {
        notifyResult({ deploymentResult: null });

        return;
      }
    }

    // (3) save config
    await this.saveConfig(savedTab, config);

    // (4) deploy
    this.deployedTabs.delete(savedTab);

    const deploymentResult = await this.deployWithConfig(savedTab, config);

    const result = {
      deploymentResult,
      endpoint: config.endpoint
    };

    if (deploymentResult.success) {
      this.cacheDeployment(savedTab, result);
    }

    // (5) notify interested parties
    notifyResult(result);

    const { response, success } = deploymentResult;

    if (!success) {
      this.onDeploymentError(response);
    } else {
      this.onDeploymentSuccess(response, {
        ...options,
        deploymentName: config.deployment.name
      });
    }

    return result;
  }

  deployWithConfig(tab, config) {
    const { file: { path } } = tab;
    const {
      deployment: { name },
      endpoint
    } = config;

    const workiteAPI = this.props._getGlobal('workiteAPI');

    return workiteAPI.deploy({
      filePath: path,
      name,
      endpoint
    });
  }

  saveTab(tab) {
    return this.props.triggerAction('save-tab', { tab });
  }

  cacheDeployment(tab, deployment) {
    this.deployedTabs.set(tab, {
      ...deployment,
      fileRevision: getFileRevision(tab.file)
    });
  }

  getCachedDeployment(tab) {
    const cachedDeployment = this.deployedTabs.get(tab);

    if (!cachedDeployment ||
        !isSameFileRevision(cachedDeployment.fileRevision, tab.file)) {
      return null;
    }

    const {
      fileRevision,
      ...deployment
    } = cachedDeployment;

    return deployment;
  }

  async canDeployWithConfig(config, options) {

    if (options.forceConfiguration) {
      return false;
    }

    // always open modal for deployment tool
    if (!options.isStart) {
      return false;
    }

    // return early for missing essential parts
    if (!config.deployment || !config.endpoint) {
      return false;
    }

    const validationResult = this.validator.validateConfig(config);
    const isConfigValid = Object.keys(validationResult).length === 0;

    if (!isConfigValid) {
      return false;
    }

    const { connectionResult } = await this.connectionChecker.check(config.endpoint);

    return connectionResult && connectionResult.success;
  }

  async getConfigFromUser(savedConfig, tab, options = {}) {

    const p = pDefer();

    const onClose = config => {
      this.closeModal();

      return p.resolve(config);
    };

    const defaultConfiguration = await this.getDefaultConfig(savedConfig, tab);

    const modalState = {
      anchor: options.anchor,
      config: defaultConfiguration,
      isStart: !!options.isStart,
      onClose
    };

    // open modal
    this.setState({
      modalState
    });

    return p.promise;
  }

  onMessageReceived = (msg, body) => {
    if (msg === 'deploy') {
      this.deploy(body);
    }
  }

  async saveConfig(tab, config) {
    const {
      endpoint,
      deployment
    } = config;

    const endpointToSave = toEndpointConfig(endpoint);

    await this.saveEndpoint(endpointToSave);

    const tabConfiguration = {
      deployment,
      endpointId: endpointToSave.id
    };

    await this.setTabConfiguration(tab, tabConfiguration);

    return config;
  }

  async getSavedConfig(tab) {

    const tabConfig = await this.getTabConfiguration(tab);

    if (!tabConfig) {
      return {};
    }

    const {
      deployment
    } = tabConfig;

    return {
      deployment,
    };
  }

  async getDefaultConfig(savedConfig, tab) {
    const deployment = {
      name: withoutExtension(tab.name)
    };

    let endpoint = {
      id: generateId(),
      contactPoint: DEFAULT_CONTACT_POINT,
      clusterId: '',
      tenantId: ''
    };

    const previousEndpoints = await this.getEndpoints();
    if (previousEndpoints.length) {
      endpoint = {
        ...endpoint,
        ...toEndpointConfig(previousEndpoints[0])
      };
    }

    return {
      deployment: {
        ...deployment,
        ...savedConfig.deployment
      },
      endpoint
    };
  }

  async saveEndpoint(endpoint) {
    await this.setEndpoints([ endpoint ]);

    return endpoint;
  }

  getEndpoints() {
    return this.props.config.get(WORKITE_ENDPOINTS_CONFIG_KEY, []);
  }

  setEndpoints(endpoints) {
    return this.props.config.set(WORKITE_ENDPOINTS_CONFIG_KEY, endpoints);
  }

  getTabConfiguration(tab) {
    return this.props.config.getForFile(tab.file, DEPLOYMENT_CONFIG_KEY);
  }

  setTabConfiguration(tab, configuration) {
    return this.props.config.setForFile(tab.file, DEPLOYMENT_CONFIG_KEY, configuration);
  }

  onDeploymentSuccess(response, options = {}) {
    const {
      displayNotification
    } = this.props;
    const distributionKey = response && (
      response.distributionKey || response.distribution_key
    );
    const content = (
      <div className={ notificationCss.DeploymentNotification }>
        {
          options.deploymentName &&
            <div><code>{ options.deploymentName }</code> deployed.</div>
        }
        {
          distributionKey &&
            <div>Resource distribution key: <code>{ distributionKey }</code></div>
        }
      </div>
    );

    if (!options.skipNotificationOnSuccess) {
      displayNotification({
        type: 'success',
        title: 'Process definition deployed',
        content,
        duration: 8000
      });
    }
  }

  onDeploymentError(response) {
    const {
      log,
      displayNotification
    } = this.props;

    displayNotification({
      type: 'error',
      title: 'Deployment failed',
      content: 'See the log for further details.',
      duration: 10000
    });

    log({
      category: 'deploy-error',
      message: getDeploymentErrorMessage(response)
    });
  }

  closeModal() {
    this.setState({ modalState: null });
  }

  onIconClicked = async () => {
    if (this.state.modalState) {
      return this.state.modalState.onClose();
    }

    this.deploy();
  }

  render() {
    const {
      modalState,
      activeTab
    } = this.state;

    const hasActiveTab = activeTab && activeTab.type !== 'empty';

    return <React.Fragment>
      { hasActiveTab &&
        <Fill slot="status-bar__file" group="8_deploy" priority={ 1 }>
          <span className="deployment-button-anchor" ref={ this.deployButtonRef }>
            <Button
              className={ modalState && !modalState.isStart ? 'active' : null }
              onClick={ this.onIconClicked }
              title="Deploy current diagram"
            >
              <Icon name="deploy" />
            </Button>
          </span>
        </Fill>
      }
      { modalState && hasActiveTab &&
        <KeyboardInteractionTrap triggerAction={ this.props.triggerAction }>
          <DeploymentPluginModal
            anchor={ modalState.anchor || this.deployButtonRef.current }
            onClose={ modalState.onClose }
            validator={ this.validator }
            onDeploy={ modalState.onClose }
            isStart={ modalState.isStart }
            config={ modalState.config }
          />
        </KeyboardInteractionTrap>
      }
    </React.Fragment>;
  }
}

// helpers //////////

function withoutExtension(name) {
  return name.replace(/\.[^.]+$/, '');
}

function getFileRevision(file = {}) {
  const {
    contents,
    lastModified,
    path
  } = file;

  return {
    contents,
    lastModified,
    path
  };
}

function isSameFileRevision(revision, file = {}) {
  return revision.path === file.path &&
    revision.lastModified === file.lastModified &&
    revision.contents === file.contents;
}

function toEndpointConfig(endpoint) {
  const {
    id,
    contactPoint,
    clusterId,
    tenantId
  } = endpoint;

  return {
    id,
    contactPoint,
    clusterId,
    tenantId
  };
}

function getDeploymentErrorMessage(response) {
  if (!response) {
    return 'Deployment failed without an error response.';
  }

  return response.details ||
    response.message ||
    (typeof response === 'string' ? response : 'Deployment failed with an unknown error.');
}
