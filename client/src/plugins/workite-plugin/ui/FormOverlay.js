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

import { Modal } from '../../../app/primitives';

import * as css from './FormOverlay.less';


export default function FormOverlay(props) {
  const {
    children,
    className,
    ...rest
  } = props;

  return (
    <Modal
      { ...rest }
      className={ classNames(css.FormOverlay, className) }
    >
      { children }
    </Modal>
  );
}

export function Section(props) {
  return (
    <section className={ css.Section }>
      { props.children }
    </section>
  );
}

Section.Header = function Header(props) {
  return (
    <h3 className={ css.SectionHeader }>
      { props.children }
    </h3>
  );
};

Section.Body = function Body(props) {
  return (
    <div className={ css.SectionBody }>
      { props.children }
    </div>
  );
};

Section.Actions = function Actions(props) {
  return (
    <div className={ css.SectionActions }>
      { props.children }
    </div>
  );
};
