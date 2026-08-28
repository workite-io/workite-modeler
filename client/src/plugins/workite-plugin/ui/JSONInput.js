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

import CodeMirror from 'codemirror';

import 'codemirror/mode/javascript/javascript';
import 'codemirror/addon/edit/closebrackets';
import 'codemirror/addon/edit/matchbrackets';
import 'codemirror/lib/codemirror.css';

import * as css from './JSONInput.less';


export default class JSONInput extends PureComponent {

  constructor(props) {
    super(props);

    this.containerRef = React.createRef();
  }

  componentDidMount() {
    const {
      autoFocus,
      id,
      value = ''
    } = this.props;

    this.editor = CodeMirror(this.containerRef.current, {
      autoCloseBrackets: true,
      lineNumbers: true,
      lineWrapping: true,
      matchBrackets: true,
      mode: 'application/json',
      tabSize: 2,
      indentUnit: 2
    });

    this.editor.setValue(value);
    this.editor.clearHistory();
    this.editor.on('change', this.handleChange);
    this.editor.on('blur', this.handleBlur);

    const input = this.editor.getInputField();

    input.id = id;
    input.setAttribute('aria-label', 'JSON editor');
    input.setAttribute('spellcheck', 'false');

    this.updateAccessibility();

    if (autoFocus) {
      const lastLine = this.editor.lastLine();

      this.editor.focus();
      this.editor.setCursor(lastLine, this.editor.getLine(lastLine).length);
    }
  }

  componentDidUpdate(previousProps) {
    const {
      value = ''
    } = this.props;

    if (value !== previousProps.value && value !== this.editor.getValue()) {
      this.editor.setValue(value);
    }

    this.updateAccessibility();
  }

  componentWillUnmount() {
    this.editor.off('change', this.handleChange);
    this.editor.off('blur', this.handleBlur);
    this.editor = null;
  }

  updateAccessibility() {
    const {
      error,
      errorId
    } = this.props;
    const input = this.editor.getInputField();

    input.setAttribute('aria-invalid', String(!!error));

    if (error && errorId) {
      input.setAttribute('aria-describedby', errorId);
    } else {
      input.removeAttribute('aria-describedby');
    }
  }

  handleChange = editor => {
    const {
      onChange
    } = this.props;

    onChange && onChange(editor.getValue());
  }

  handleBlur = () => {
    const {
      onBlur
    } = this.props;

    onBlur && onBlur();
  }

  render() {
    const {
      error
    } = this.props;

    return (
      <div
        className={ classNames(css.JSONInput, {
          'is-invalid': !!error
        }) }
        ref={ this.containerRef }
      />
    );
  }
}
