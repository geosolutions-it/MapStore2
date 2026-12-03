/*
 * Copyright 2022, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import SidebarMenu from "../SidebarMenu";
import { getPluginForTest } from './pluginsTestUtils';

describe('SidebarMenu Plugin', () => {
    beforeEach(() => {
        document.body.innerHTML = '<div id="container"></div>';
    });

    afterEach(() => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
    });

    it('default configuration', () => {
        document.getElementById('container').style.height = '600px';
        const { Plugin } = getPluginForTest(SidebarMenu, {});
        const items = [{
            name: 'test',
            position: 1,
            text: 'Test Item'
        }, {
            name: 'test2',
            position: 2,
            text: 'Test Item 2'
        }];
        ReactDOM.render(<Plugin items={items}/>, document.getElementById("container"));
        const sidebarMenuContainer = document.getElementById('mapstore-sidebar-menu-container');
        expect(sidebarMenuContainer).toExist();
        const elements = document.querySelectorAll('#mapstore-sidebar-menu > button, #mapstore-sidebar-menu #extra-items + .dropdown-menu li');
        expect(elements.length).toBe(2);
    });

    it('sidebar menu with full height', () => {
        document.getElementById('container').style.height = '600px';
        const { Plugin } = getPluginForTest(SidebarMenu, {});
        const items = [{
            name: 'test',
            position: 1,
            text: 'Test Item'
        }, {
            name: 'test2',
            position: 2,
            text: 'Test Item 2'
        }];
        ReactDOM.render(<Plugin items={items} did={123} />, document.getElementById("container"));
        const sidebarMenuContainer = document.getElementById('mapstore-sidebar-menu-container');
        expect(sidebarMenuContainer).toExist();
        const elements = document.querySelectorAll('#mapstore-sidebar-menu > button, #mapstore-sidebar-menu #extra-items + .dropdown-menu li');
        expect(elements.length).toBe(2);
    });

    it('renders default data-ms-id', () => {
        document.getElementById('container').style.height = '600px';
        const { Plugin } = getPluginForTest(SidebarMenu, {});
        const items = [{ name: 'test', position: 1, text: 'Test Item' }];
        ReactDOM.render(<Plugin items={items}/>, document.getElementById("container"));
        expect(document.querySelector('[data-ms-id="sidebar-btn-test"]')).toExist();
    });

    it('keeps configured dataMsId', () => {
        document.getElementById('container').style.height = '600px';
        const { Plugin } = getPluginForTest(SidebarMenu, {});
        const items = [{ name: 'test', position: 1, text: 'Test Item', dataMsId: 'custom-id' }];
        ReactDOM.render(<Plugin items={items}/>, document.getElementById("container"));
        expect(document.querySelector('[data-ms-id="custom-id"]')).toExist();
        expect(document.querySelector('[data-ms-id="sidebar-btn-test"]')).toNotExist();
    });

    it('forwards data-ms-id to custom tool', () => {
        document.getElementById('container').style.height = '600px';
        const { Plugin } = getPluginForTest(SidebarMenu, {});
        const CustomTool = ({ component: Component, dataMsId }) => <Component glyph="x" labelId="x" dataMsId={dataMsId} onClick={() => {}}/>;
        const items = [{ name: 'custom', position: 1, tool: CustomTool }];
        ReactDOM.render(<Plugin items={items}/>, document.getElementById("container"));
        const button = document.querySelector('[data-ms-id="sidebar-btn-custom"]');
        expect(button).toExist();
        expect(button.tagName).toBe('BUTTON');
    });

    it('renders data-ms-id on overflow items', () => {
        document.getElementById('container').style.height = '80px';
        const { Plugin } = getPluginForTest(SidebarMenu, {});
        const CustomTool = ({ component: Component, dataMsId, menuItem }) => <Component menuItem={menuItem} glyph="x" labelId="x" dataMsId={dataMsId} onClick={() => {}}/>;
        const items = [
            { name: 'first', position: 1, text: 'First' },
            { name: 'second', position: 2, text: 'Second' },
            { name: 'custom', position: 3, tool: CustomTool }
        ];
        ReactDOM.render(<Plugin items={items}/>, document.getElementById("container"));
        expect(document.getElementById('extra-items')).toExist();
        const menu = document.querySelector('#extra-items + .dropdown-menu');
        expect(menu).toExist();
        expect(menu.querySelector('[data-ms-id="sidebar-btn-second"]')).toExist();
        expect(menu.querySelector('[data-ms-id="sidebar-btn-custom"]')).toExist();
    });
});
