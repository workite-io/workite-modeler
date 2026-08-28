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

import classNames from 'classnames';

import { Fill } from '../../../app/slot-fill';

import PlayIcon from 'icons/Play.svg';

import { Button } from '../../../app/primitives';

import StartInstanceModal from './StartInstanceModal';

import * as css from './StartInstancePlugin.less';
import * as notificationCss from '../deployment-plugin/DeploymentNotifications.less';

import pDefer from 'p-defer';


export default class StartInstancePlugin extends PureComponent {

  constructor(props) {
    super(props);

    this.state = {
      hasActiveTab: false,
      modalOpen: false,
      process: null,
      starting: false
    };

    this.startButtonRef = React.createRef();
  }

  componentDidMount() {
    this.props.subscribe('app.activeTabChanged', ({ activeTab }) => {
      this.setState({
        hasActiveTab: activeTab && activeTab.type !== 'empty'
      });
    });
  }


  async startInstance() {
    this.setState({ starting: true });

    let deployment;

    try {
      deployment = await this.deployActiveTab();
    } catch (error) {
      this.setState({ starting: false });

      throw error;
    }

    const {
      deploymentResult,
      endpoint
    } = deployment;

    // cancel on deployment error or deployment cancelled
    if (!deploymentResult || !deploymentResult.success) {
      this.setState({ starting: false });

      return;
    }

    const { response } = deploymentResult;
    const processDefinitionKey = response.distributionKey || response.distribution_key;

    this.setState({
      modalOpen: true,
      process: {
        endpoint,
        processDefinitionKey
      }
    });
  }

  startProcessInstance = async (process, endpoint) => {
    const workiteAPI = this.props._getGlobal('workiteAPI');

    const result = await workiteAPI.run({ ...process, endpoint });

    if (!result.success) {
      return result;
    }

    const processInstanceKey = result.response && (
      result.response.processInstanceKey || result.response.process_instance_key
    );

    this.props.displayNotification({
      type: 'success',
      title: 'Process instance deployed and started successfully',
      content: processInstanceKey && (
        <div className={ notificationCss.DeploymentNotification }>
          Process instance key: <code>{ processInstanceKey }</code>
        </div>
      ),
      duration: 10000
    });

    return result;
  }

  onIconClicked = async () => {
    if (this.state.starting) {
      return;
    }

    return this.startInstance();
  }

  closeModal = () => {
    this.setState({
      modalOpen: false,
      process: null,
      starting: false
    });
  }

  handleStart = async variables => {
    const {
      endpoint,
      processDefinitionKey
    } = this.state.process;

    this.setState({
      modalOpen: false
    });

    try {
      return await this.startProcessInstance({
        processDefinitionKey,
        variables
      }, endpoint);
    } finally {
      this.setState({
        process: null,
        starting: false
      });
    }
  }

  deployActiveTab() {
    const deferred = pDefer();
    const body = {
      isStart: true,
      forceConfiguration: true,
      skipNotificationOnSuccess: true,
      anchor: this.startButtonRef.current,
      done: deferred.resolve
    };

    this.props.broadcastMessage('deploy', body);

    return deferred.promise;
  }

  render() {

    const {
      hasActiveTab,
      modalOpen,
      starting
    } = this.state;

    return <React.Fragment>
      {
        hasActiveTab &&
        <Fill slot="status-bar__file" group="8_deploy" priority={ 0 }>
          <span ref={ this.startButtonRef }>
            <Button
              onClick={ this.onIconClicked }
              title="Start Current Diagram"
              className={ classNames(css.StartInstancePlugin, {
                active: modalOpen || starting
              }) }
              disabled={ starting }
            >
              <PlayIcon className="icon" />
            </Button>
          </span>
        </Fill>
      }
      {
        modalOpen && hasActiveTab &&
          <StartInstanceModal
            anchor={ this.startButtonRef.current }
            onClose={ this.closeModal }
            onStart={ this.handleStart }
          />
      }
    </React.Fragment>;
  }
}
