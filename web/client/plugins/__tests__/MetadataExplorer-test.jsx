/*
 * Copyright 2023, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import MetadataExplorerPlugin from '../MetadataExplorer';
import TableOfContentItemButton from '../TOC/components/TableOfContentItemButton';
import { StatusTypes } from '../TOC/utils/TOCUtils';
import { getPluginForTest } from './pluginsTestUtils';

describe('MetadataExplorer Plugin', () => {
    beforeEach(() => {
        document.body.innerHTML = '<div id="container"></div>';
    });

    afterEach(() => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
    });

    it('creates a MetadataExplorerPlugin plugin with default configuration', () => {
        const {Plugin} = getPluginForTest(MetadataExplorerPlugin, {});
        ReactDOM.render(<Plugin/>, document.getElementById("container"));
        expect(document.getElementById('catalog-root')).toBeTruthy();
    });
    it('test MetadataExplorerPlugin plugin on mount', () => {
        const {Plugin, actions} = getPluginForTest(MetadataExplorerPlugin, {});
        ReactDOM.render(<Plugin/>, document.getElementById("container"));

        expect(actions.length).toBeTruthy();
        expect(actions.map(a => a.type).includes("CATALOG:INIT_PLUGIN")).toBeTruthy();
    });
    it('test MetadataExplorerPlugin plugin on unmount', () => {
        const {Plugin, actions} = getPluginForTest(MetadataExplorerPlugin, {});
        ReactDOM.render(<Plugin/>, document.getElementById("container"));

        ReactDOM.render(<div/>, document.getElementById("container"));
        expect(actions.length).toBeTruthy();
        expect(actions.map(a => a.type).includes("CATALOG:CATALOG_CLOSE")).toBeTruthy();
    });
    it('renders the catalog panel with the data-ms-id attribute', () => {
        const { Plugin } = getPluginForTest(MetadataExplorerPlugin, { controls: { metadataexplorer: { enabled: true } } });
        ReactDOM.render(<Plugin/>, document.getElementById("container"));
        const panels = document.querySelectorAll('[data-ms-id="catalog-panel"]');
        expect(panels.length).toBe(1);
        expect(panels[0].tagName).toBe('DIV');
        expect(panels[0].className).toContain('panel');
        // dataMsId on the react-bootstrap Panel would be rendered as the invalid attribute datamsid
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
    it('renders the TOC add layer button with the data-ms-id attribute', () => {
        const { Component: AddLayerButton } = MetadataExplorerPlugin.MetadataExplorerPlugin.TOC;
        ReactDOM.render(
            <Provider store={createStore(() => ({}))}>
                <AddLayerButton
                    config={{}}
                    status={StatusTypes.DESELECT}
                    statusTypes={StatusTypes}
                    selectedNodes={[]}
                    itemComponent={TableOfContentItemButton}
                />
            </Provider>,
            document.getElementById("container")
        );
        const buttons = document.querySelectorAll('[data-ms-id="toc-add-layer"]');
        expect(buttons.length).toBe(1);
        expect(buttons[0].tagName).toBe('BUTTON');
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
});
