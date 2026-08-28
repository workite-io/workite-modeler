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

import { mount } from 'enzyme';

import DeploymentPluginModal from '../DeploymentPluginModal';

describe('<DeploymentPluginModal>', () => {

  it('should render', () => {
    createDeploymentPluginModal();
  });

  it('should render deployment fields', () => {

    // given
    const { wrapper } = createDeploymentPluginModal();
    const labels = wrapper.find('label').map(label => label.text());

    // then
    expect(labels).to.include('Deployment name');
    expect(labels).to.include('Cluster endpoint');
    expect(labels).to.include('Cluster ID');
    expect(labels).to.include('Tenant ID');
    expect(wrapper.find('input.form-control')).to.have.lengthOf(4);
  });


  it('should check connection initially', (done) => {

    // given
    const spy = sinon.spy();
    const validator = {
      createConnectionChecker: () => createConnectionChecker({ check: spy })
    };
    createDeploymentPluginModal({ validator });

    // then
    setTimeout(() => {
      expect(spy).to.have.been.called;
      done();
    }, 500);
  });


  it('should deploy', done => {

    // given
    const { wrapper } = createDeploymentPluginModal({ onDeploy });

    // when
    const form = wrapper.find('form');
    form.simulate('submit');

    // then
    function onDeploy() {
      done();
    }
  });


  it('should continue to variables when starting an instance', () => {

    // given
    const { wrapper } = createDeploymentPluginModal({ isStart: true });

    // then
    expect(wrapper.find('button[type="submit"]').text()).to.eql('Next');
  });


  it('should close when Escape is pressed', () => {

    // given
    const onClose = sinon.spy();
    const { wrapper } = createDeploymentPluginModal({ onClose });

    // when
    document.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape'
    }));

    // then
    expect(onClose).to.have.been.called;

    wrapper.unmount();
  });
});


const createDeploymentPluginModal = ({ ...props } = {}) => {

  const config = createConfig(props.config);
  const validator = new Validator(props.validator);

  const wrapper = mount(<DeploymentPluginModal
    validator={ validator }
    onDeploy={ noop }
    onClose={ noop }
    { ...props }
    config={ config }
  />);

  const instance = wrapper.instance();

  return { wrapper, instance };
};

function Validator({ ...overrides } = {}) {
  this.createConnectionChecker = createConnectionChecker;

  Object.assign(this, overrides);
}

function createConfig({ endpoint = {}, deployment = {} } = {}) {
  return {
    deployment: {
      name: 'name',
      ...deployment
    },
    endpoint: {
      contactPoint: 'https://google.com',
      clusterId: 'cluster-a',
      tenantId: 'tenant-a',
      ...endpoint
    }
  };
}

function noop() {}

function createConnectionChecker({ ...overrides } = {}) {
  return {
    subscribe: noop,
    unsubscribe: noop,
    check() {
      return { connectionResult: { success: true } };
    },
    ...overrides
  };
}
