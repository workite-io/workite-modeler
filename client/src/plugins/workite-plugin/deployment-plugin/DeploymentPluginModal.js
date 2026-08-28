/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

import React from 'react';

import {
  MODAL_TITLE,
  DEPLOY,
  NEXT,
  DEPLOYMENT_NAME,
  CONTACT_POINT,
  CLUSTER_ID,
  TENANT_ID,
  DEPLOYMENT_NAME_HINT,
  CONTACT_POINT_HINT,
  ERROR_REASONS,
  CONNECTION_ERROR_MESSAGES
} from './DeploymentPluginConstants';

import {
  Formik,
  Field
} from 'formik';

import { TextInput } from './ui';

import FormOverlay, {
  Section
} from '../ui/FormOverlay';


const CONNECTION_STATE = {
  INITIAL: 'initial',
  INVALID_ENDPOINT: 'invalidEndpoint',
  ERROR: 'error',
  CONNECTED: 'connected'
};

export default class DeploymentPluginModal extends React.PureComponent {

  constructor(props) {
    super(props);

    this.state = {
      connectionState: { type: CONNECTION_STATE.INITIAL }
    };

    const { validator } = props;

    this.validatorFunctionsByFieldNames = {
      deploymentName: validator.validateNonEmpty,
      contactPoint: validator.validateWorkiteContactPoint,
      clusterId: validator.validateClusterId,
      tenantId: validator.validateTenantId
    };

    this.connectionChecker = validator.createConnectionChecker();
  }

  async componentDidMount() {
    this.connectionChecker.subscribe({
      onComplete: this.handleConnectionCheckResult
    });
  }

  componentWillUnmount() {
    this.connectionChecker.unsubscribe();
  }

  endpointConfigurationFieldError = (meta, fieldName) => {
    return this.getConnectionError(fieldName) || (meta.touched && meta.error);
  }

  getConnectionError(rawFieldName) {
    const { connectionState } = this.state;

    // no connection error
    if (connectionState.type !== CONNECTION_STATE.ERROR) {
      return;
    }

    const fieldName = rawFieldName.replace('endpoint.', '');
    const { failureReason } = connectionState;

    switch (failureReason) {
    case ERROR_REASONS.CONTACT_POINT_UNAVAILABLE:
      return fieldName === 'contactPoint' &&
        CONNECTION_ERROR_MESSAGES[failureReason];
    case ERROR_REASONS.CLUSTER_UNAVAILABLE:
      return fieldName === 'clusterId' &&
        CONNECTION_ERROR_MESSAGES[failureReason];
    case ERROR_REASONS.UNKNOWN:
      return fieldName === 'contactPoint' && CONNECTION_ERROR_MESSAGES[failureReason];
    }
  }

  scheduleConnectionCheck = formValues => {
    this.connectionChecker.check(formValues.endpoint);
  }

  handleConnectionCheckResult = result => {
    const { connectionResult, endpointErrors } = result;

    if (endpointErrors) {
      return this.setConnectionState({ type: CONNECTION_STATE.INVALID_ENDPOINT });
    }

    if (!connectionResult.success) {
      return this.setConnectionState({
        type: CONNECTION_STATE.ERROR,
        failureReason: connectionResult.reason
      });
    }

    return this.setConnectionState({ type: CONNECTION_STATE.CONNECTED });
  }

  setConnectionState(connectionState) {
    this.setState({ connectionState });
  }

  handleFormSubmit = async (values, { setSubmitting }) => {

    // check connection
    const { connectionResult } = await this.connectionChecker.check(values.endpoint);

    if (!connectionResult || !connectionResult.success) {
      return setSubmitting(false);
    }

    this.props.onDeploy(values);
  }

  render() {

    const {
      onClose: closeModal,
      config,
      isStart,
      anchor
    } = this.props;

    const onClose = () => closeModal();

    const {
      validatorFunctionsByFieldNames
    } = this;

    return (
      <FormOverlay
        anchor={ anchor }
        onClose={ onClose }
      >
        <Formik
          initialValues={ config }
          onSubmit={ this.handleFormSubmit }
          validate={ this.scheduleConnectionCheck }
          validateOnMount
        >
          {
            form => (
              <form onSubmit={ form.handleSubmit }>
                <Section>
                  <Section.Header>{ MODAL_TITLE }</Section.Header>
                  <Section.Body>
                    <fieldset>
                      <div className="fields">
                        <Field
                          name="deployment.name"
                          component={ TextInput }
                          label={ DEPLOYMENT_NAME }
                          hint={ DEPLOYMENT_NAME_HINT }
                          validate={ validatorFunctionsByFieldNames.deploymentName }
                          autoFocus
                        />
                        <Field
                          name="endpoint.contactPoint"
                          component={ TextInput }
                          label={ CONTACT_POINT }
                          fieldError={ this.endpointConfigurationFieldError }
                          hint={ CONTACT_POINT_HINT }
                          validate={ validatorFunctionsByFieldNames.contactPoint }
                        />
                        <Field
                          name="endpoint.clusterId"
                          component={ TextInput }
                          label={ CLUSTER_ID }
                          fieldError={ this.endpointConfigurationFieldError }
                          validate={ validatorFunctionsByFieldNames.clusterId }
                        />
                        <Field
                          name="endpoint.tenantId"
                          component={ TextInput }
                          label={ TENANT_ID }
                          validate={ validatorFunctionsByFieldNames.tenantId }
                        />
                      </div>
                    </fieldset>
                    <Section.Actions>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={ form.isSubmitting }
                      >
                        { isStart ? NEXT : DEPLOY }
                      </button>
                    </Section.Actions>
                  </Section.Body>
                </Section>
              </form>
            )
          }
        </Formik>
      </FormOverlay>
    );
  }
}
