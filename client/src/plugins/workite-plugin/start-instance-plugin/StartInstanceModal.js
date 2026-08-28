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

import FormOverlay, {
  Section
} from '../ui/FormOverlay';

import JSONInput from '../ui/JSONInput';


export default class StartInstanceModal extends PureComponent {

  constructor(props) {
    super(props);

    this.state = {
      variables: '{}',
      error: null
    };
  }

  handleChange = variables => {
    this.setState({
      variables,
      error: validateVariables(variables)
    });
  }

  handleSubmit = event => {
    event.preventDefault();

    const {
      variables
    } = this.state;
    const error = validateVariables(variables);

    if (error) {
      return this.setState({ error });
    }

    this.props.onStart(parseVariables(variables));
  }

  render() {
    const {
      anchor,
      onClose
    } = this.props;
    const {
      error,
      variables
    } = this.state;

    return (
      <FormOverlay
        anchor={ anchor }
        onClose={ onClose }
      >
        <form onSubmit={ this.handleSubmit }>
          <Section>
            <Section.Header>Start process instance</Section.Header>
            <Section.Body>
              <fieldset>
                <div className="fields">
                  <div className="form-group">
                    <label htmlFor="process-instance-variables">
                      Variables <span className="optional">(optional)</span>
                    </label>
                    <JSONInput
                      id="process-instance-variables"
                      value={ variables }
                      onChange={ this.handleChange }
                      autoFocus
                      error={ error }
                      errorId="process-instance-variables-error"
                    />
                    {
                      error &&
                        <div
                          id="process-instance-variables-error"
                          className="invalid-feedback"
                          role="alert"
                        >
                          { error }
                        </div>
                    }
                  </div>
                </div>
              </fieldset>
              <Section.Actions>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={ !!error }
                >
                  Start
                </button>
              </Section.Actions>
            </Section.Body>
          </Section>
        </form>
      </FormOverlay>
    );
  }
}

export function validateVariables(variables) {
  if (!variables || !variables.trim()) {
    return null;
  }

  try {
    const parsed = JSON.parse(variables);

    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') {
      return 'Variables must be a JSON object.';
    }
  } catch (error) {
    return 'Variables must contain valid JSON.';
  }

  return null;
}

function parseVariables(variables) {
  return variables && variables.trim() ? JSON.parse(variables) : {};
}
