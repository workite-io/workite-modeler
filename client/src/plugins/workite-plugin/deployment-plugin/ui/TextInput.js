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

import classNames from 'classnames';

import FormFeedback from './FormFeedback';

import {
  fieldError as defaultFieldError
} from './Util';


export default function TextInput(props) {

  const {
    hint,
    label,
    field,
    form,
    fieldError,
    children,
    className,
    type = 'text',
    ...restProps
  } = props;

  const {
    name: fieldName,
    value: fieldValue
  } = field;

  const meta = form.getFieldMeta(fieldName);

  const error = (fieldError || defaultFieldError)(meta, fieldName);
  const errorId = `${fieldName}-error`;

  return (
    <React.Fragment>
      <div className="form-group">
        <label htmlFor={ fieldName }>{ label }</label>
        <input
          { ...field }
          { ...restProps }
          type={ type }
          value={ fieldValue || '' }
          disabled={ form.isSubmitting }
          className={ classNames('form-control', className, {
            'is-invalid': !!error
          }) }
          id={ fieldName }
          placeholder={ hint }
          aria-invalid={ !!error }
          aria-describedby={ error ? errorId : undefined }
        />
        <FormFeedback
          error={ error }
          id={ errorId }
        />
      </div>
    </React.Fragment>
  );
}
