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

import StartInstanceModal, {
  validateVariables
} from '../StartInstanceModal';

import JSONInput from '../../ui/JSONInput';


describe('<StartInstanceModal>', () => {

  it('should render variables in JSON editor', () => {

    // when
    const wrapper = shallow(
      <StartInstanceModal onStart={ noop } />
    );

    // then
    expect(wrapper.find(JSONInput)).to.have.lengthOf(1);
    expect(wrapper.find(JSONInput).prop('value')).to.eql('{}');
  });


  it('should accept empty variables', () => {
    expect(validateVariables('')).not.to.exist;
    expect(validateVariables('  ')).not.to.exist;
  });


  it('should accept a JSON object', () => {
    expect(validateVariables('{ "orderId": 123 }')).not.to.exist;
  });


  it('should reject malformed JSON', () => {
    expect(validateVariables('{ "orderId": }')).to.eql(
      'Variables must contain valid JSON.'
    );
  });


  it('should reject a JSON value that is not an object', () => {
    expect(validateVariables('[ 1, 2 ]')).to.eql(
      'Variables must be a JSON object.'
    );
    expect(validateVariables('null')).to.eql(
      'Variables must be a JSON object.'
    );
  });


  it('should submit parsed variables', () => {

    // given
    const onStart = sinon.spy();
    const wrapper = shallow(
      <StartInstanceModal onStart={ onStart } />
    );
    const instance = wrapper.instance();
    instance.setState({
      variables: '{ "orderId": 123 }'
    });

    // when
    instance.handleSubmit({
      preventDefault() {}
    });

    // then
    expect(onStart).to.have.been.calledWith({
      orderId: 123
    });
  });


  it('should not submit invalid variables', () => {

    // given
    const onStart = sinon.spy();
    const wrapper = shallow(
      <StartInstanceModal onStart={ onStart } />
    );
    const instance = wrapper.instance();
    instance.setState({
      variables: '{ invalid }'
    });

    // when
    instance.handleSubmit({
      preventDefault() {}
    });

    // then
    expect(onStart).not.to.have.been.called;
    expect(instance.state.error).to.exist;
  });
});

function noop() {}
