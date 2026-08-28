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

import { isFunction } from 'min-dash';

import * as css from './PropertiesContainer.less';

export const DEFAULT_LAYOUT = {
  open: true,
  width: 280
};

export const MIN_WIDTH = 280;
export const MAX_WIDTH = 650;
export const CLOSED_THRESHOLD = 50;


/**
 * Container for properties panel that can be resized and toggled.
 */
class PropertiesContainerWrapped extends PureComponent {
  constructor(props) {
    super(props);

    this.ref = new React.createRef();

    this.context = {};
  }

  handleResizeStart = event => {
    if (typeof event.button === 'number' && event.button !== 0) {
      return;
    }

    event.preventDefault();

    const {
      open,
      width
    } = getLayoutFromProps(this.props);

    this.context = {
      open,
      startWidth: width,
      startX: event.clientX
    };

    document.addEventListener('mousemove', this.handleResizeMove);
    document.addEventListener('mouseup', this.handleResizeEnd);
    document.body.classList.add('properties-resizing');
  }

  handleResizeMove = event => {
    this.handleResize(null, {
      x: event.clientX - this.context.startX
    });
  }

  handleResize = (_, delta) => {
    const { x: dx } = delta;

    if (dx === 0) {
      return;
    }

    const { startWidth } = this.context;

    const {
      open,
      width
    } = getLayout(dx, startWidth);

    this.context = {
      ...this.context,
      open,
      width
    };

    if (this.ref.current) {
      this.ref.current.classList.toggle('open', open);
      this.ref.current.style.width = `${ open ? width : 0 }px`;
    }
  }

  handleResizeEnd = () => {
    document.removeEventListener('mousemove', this.handleResizeMove);
    document.removeEventListener('mouseup', this.handleResizeEnd);
    document.body.classList.remove('properties-resizing');

    const {
      open,
      width
    } = this.context;

    if (typeof open === 'undefined') {
      return;
    }

    this.context = {};

    this.changeLayout({
      propertiesPanel: {
        open,
        width
      }
    });
  }

  componentWillUnmount() {
    document.removeEventListener('mousemove', this.handleResizeMove);
    document.removeEventListener('mouseup', this.handleResizeEnd);
    document.body.classList.remove('properties-resizing');
  }

  changeLayout = (layout = {}) => {
    const { onLayoutChanged } = this.props;

    if (isFunction(onLayoutChanged)) {
      onLayoutChanged(layout);
    }
  }

  render() {
    const {
      className,
      forwardedRef
    } = this.props;

    const {
      open,
      width
    } = getLayoutFromProps(this.props);

    return (
      <div
        ref={ this.ref }
        className={ classNames(
          css.PropertiesContainer,
          className,
          { open }
        ) }
        style={ { width } }>
        <div
          className="resize-handle"
          role="separator"
          aria-orientation="vertical"
          onMouseDown={ this.handleResizeStart }
        >
          { !open && <span className="handlebar"></span> }
        </div>
        <div className="properties-container" ref={ forwardedRef }></div>
      </div>
    );
  }

}

export default React.forwardRef(
  function PropertiesContainer(props, ref) {
    return <PropertiesContainerWrapped { ...props } forwardedRef={ ref } />;
  }
);

// helpers //////////

function getLayout(dx, initialWidth) {
  const resizedWidth = initialWidth - dx;
  const open = resizedWidth > CLOSED_THRESHOLD;

  const width = open
    ? Math.max(MIN_WIDTH, Math.min(resizedWidth, MAX_WIDTH))
    : DEFAULT_LAYOUT.width;

  return {
    open,
    width
  };
}

function getLayoutFromProps(props) {
  const layout = props.layout || {};

  const propertiesPanel = layout.propertiesPanel || DEFAULT_LAYOUT;

  const { open } = propertiesPanel;

  const width = open ? propertiesPanel.width : 0;

  return {
    open,
    width
  };
}
