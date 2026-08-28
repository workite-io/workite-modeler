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

import JSONInput from '../JSONInput';


describe('<JSONInput>', () => {

  it('should render JSON value', () => {

    // when
    const wrapper = mount(
      <JSONInput
        id="variables"
        value={ '{\n  "orderId": 123\n}' }
      />
    );

    // then
    expect(wrapper.instance().editor.getValue()).to.eql(
      '{\n  "orderId": 123\n}'
    );

    wrapper.unmount();
  });


  it('should notify about changes', () => {

    // given
    const onChange = sinon.spy();
    const wrapper = mount(
      <JSONInput
        id="variables"
        value="{}"
        onChange={ onChange }
      />
    );

    // when
    wrapper.instance().editor.setValue('{ "orderId": 123 }');

    // then
    expect(onChange).to.have.been.calledWith('{ "orderId": 123 }');

    wrapper.unmount();
  });


  it('should expose validation state', () => {

    // when
    const wrapper = mount(
      <JSONInput
        id="variables"
        value="{}"
        error="Invalid JSON"
        errorId="variables-error"
      />
    );
    const input = wrapper.instance().editor.getInputField();

    // then
    expect(wrapper.find('.is-invalid')).to.have.lengthOf(1);
    expect(input.getAttribute('aria-invalid')).to.eql('true');
    expect(input.getAttribute('aria-describedby')).to.eql('variables-error');

    wrapper.unmount();
  });
});
