/**
 * Copyright Camunda Services GmbH and/or licensed to Camunda Services GmbH
 * under one or more contributor license agreements. See the NOTICE file
 * distributed with this work for additional information regarding copyright
 * ownership.
 *
 * Camunda licenses this file to you under the MIT; you may not use this file
 * except in compliance with the MIT License.
 */

import BpmnModeler from '@workite-io/workite-temp-bpmn-js/lib/workite/Modeler';

import addExporterModule from '@bpmn-io/add-exporter';

import workiteModdle from '@workite-io/workite-bpmn-moddle/resources/workite.json';

import completeDirectEditingModule from './features/complete-direct-editing';
import globalClipboardModule from './features/global-clipboard';
import handToolOnSpaceModule from './features/hand-tool-on-space';

import propertiesPanelKeyboardBindingsModule from './features/properties-panel-keyboard-bindings';

import Flags, { DISABLE_ADJUST_ORIGIN } from '../../../../util/Flags';

import '@workite-io/workite-temp-bpmn-js/dist/assets/diagram-js.css';
import '@workite-io/workite-temp-bpmn-js/dist/assets/bpmn-js.css';
import '@workite-io/workite-temp-bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css';
import '@workite-io/workite-temp-bpmn-js/dist/assets/diagram-js-minimap.css';
import '@workite-io/workite-temp-bpmn-js/dist/assets/properties-panel.css';


export default class WorkiteBpmnModeler extends BpmnModeler {

  constructor(options = {}) {

    super({
      ...options,
      moddleExtensions: {
        ...options.moddleExtensions,
        workite: workiteModdle
      },
      disableAdjustOrigin: Flags.get(DISABLE_ADJUST_ORIGIN)
    });
  }
}

const defaultModules = BpmnModeler.prototype._modules;

const extensionModules = [
  addExporterModule,
  completeDirectEditingModule,
  globalClipboardModule,
  handToolOnSpaceModule,
  propertiesPanelKeyboardBindingsModule
];

WorkiteBpmnModeler.prototype._modules = [
  ...defaultModules,
  ...extensionModules
];
