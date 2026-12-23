/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';

import ToolsContainer from '../ToolsContainer';

const RawToolsContainer = ToolsContainer.WrappedComponent;

describe('ToolsContainer', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('getToolConfig without dataMsId', () => {
        const toolCfg = { bsStyle: 'primary' };
        const instance = new RawToolsContainer({ toolCfg });
        expect(instance.getToolConfig({ name: 'tool' })).toBe(toolCfg);
    });

    it('getToolConfig with dataMsId', () => {
        const toolCfg = { bsStyle: 'primary' };
        const instance = new RawToolsContainer({ toolCfg });
        const result = instance.getToolConfig({ name: 'tool', dataMsId: 'tool-id' });
        expect(result).toEqual({ bsStyle: 'primary', dataMsId: 'tool-id' });
        expect(toolCfg.dataMsId).toNotExist();
    });

    it('getToolConfig custom tool with dataMsId', () => {
        const instance = new RawToolsContainer({ toolCfg: { bsStyle: 'primary' } });
        const tool = { name: 'tool', tool: () => null, dataMsId: 'tool-id' };
        expect(instance.getToolConfig(tool)).toEqual({ dataMsId: 'tool-id' });
    });

    it('getToolConfig custom tool without dataMsId', () => {
        const instance = new RawToolsContainer({ toolCfg: { bsStyle: 'primary' } });
        expect(instance.getToolConfig({ name: 'tool', tool: () => null })).toEqual({});
    });

    it('forwards dataMsId to custom tool', () => {
        const CustomTool = ({ dataMsId }) => <button data-ms-id={dataMsId}/>;
        const tools = [{ name: 'tool', tool: CustomTool, dataMsId: 'tool-id' }];
        ReactDOM.render(
            <RawToolsContainer id="tools" stateSelector="tools" tools={tools}/>,
            document.getElementById("container")
        );
        expect(document.querySelector('[data-ms-id="tool-id"]')).toExist();
    });
});
