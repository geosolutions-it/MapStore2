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
import { Provider } from 'react-redux';
import { Simulate } from 'react-dom/test-utils';

import ResourceDetailsPlugin from '../ResourceDetails';
import SidebarMenuPlugin from '../../SidebarMenu';
import BrandNavbarPlugin from '../BrandNavbar';
import { getPluginForTest } from '../../__tests__/pluginsTestUtils';

const createMapState = (id = 1, name = 'Test Map') => ({
    map: {
        present: {
            info: { id, name }
        }
    }
});

describe('ResourceDetailsPlugin integration and behavior', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('orders container priorities with ResourcesGrid highest, followed by BrandNavbar and SidebarMenu', () => {
        const pluginConfig = ResourceDetailsPlugin.ResourceDetailsPlugin;
        expect(pluginConfig.ResourcesGrid.priority).toBeGreaterThan(pluginConfig.BrandNavbar.priority);
        expect(pluginConfig.BrandNavbar.priority).toBeGreaterThan(pluginConfig.SidebarMenu.priority);
    });

    it('mounts the details action in SidebarMenu and opens details on click', () => {
        const mountNode = document.getElementById('container');
        mountNode.style.height = '600px';

        const { Plugin: SidebarMenuComponent, store } = getPluginForTest(
            SidebarMenuPlugin,
            createMapState(1, 'Test Map'),
            { ResourceDetailsPlugin },
            [],
            ResourceDetailsPlugin.reducers
        );

        const sidebarConfig = {
            ...ResourceDetailsPlugin.ResourceDetailsPlugin.SidebarMenu,
            name: 'ResourceDetails',
            cfg: {
                resourceType: 'MAP'
            }
        };

        ReactDOM.render(<SidebarMenuComponent items={[sidebarConfig]} />, mountNode);
        const iconEl = document.querySelector('#mapstore-sidebar-menu button .glyphicon-details');
        expect(iconEl).toBeTruthy();

        Simulate.click(iconEl.closest('button'));
        expect(store.getState().resources?.showDetails).toBe(true);
        expect(store.getState().resources?.selectedResource?.id).toBe(1);
    });

    it('omits the SidebarMenu button when resourceType is omitted', () => {
        const { Plugin: DetailsComponent, containers, store } = getPluginForTest(ResourceDetailsPlugin, {});
        expect(DetailsComponent).toBeTruthy();

        const MenuTool = containers.SidebarMenu.tool;
        const DummyButton = ({ glyph }) => <button className={`mock-${glyph}`} />;

        ReactDOM.render(
            <Provider store={store}>
                <MenuTool component={DummyButton} />
            </Provider>,
            document.getElementById('container')
        );
        expect(document.querySelector('.mock-details')).toBeFalsy();
    });

    it('activates showDetails and selects the current resource when the SidebarMenu tool is clicked', () => {
        const { containers, store } = getPluginForTest(
            ResourceDetailsPlugin,
            createMapState(42, 'Sample Map')
        );

        const MenuTool = containers.SidebarMenu.tool;
        const DummyButton = ({ active, onClick, glyph }) => (
            <button
                className={active ? 'active' : 'inactive'}
                data-glyph={glyph}
                onClick={onClick}
            />
        );

        ReactDOM.render(
            <Provider store={store}>
                <MenuTool resourceType="MAP" component={DummyButton} />
            </Provider>,
            document.getElementById('container')
        );

        const triggerBtn = document.querySelector('button[data-glyph="details"]');
        expect(triggerBtn).toBeTruthy();
        expect(triggerBtn.className).toBe('inactive');

        Simulate.click(triggerBtn);
        expect(store.getState().resources.showDetails).toBe(true);
        expect(store.getState().resources.selectedResource.id).toBe(42);
        expect(triggerBtn.className).toBe('active');
    });

    it('mounts the details action in BrandNavbar and updates state on click', () => {
        const { Plugin: BrandNavbarComponent, store } = getPluginForTest(
            BrandNavbarPlugin,
            createMapState(1, 'Test Map'),
            { ResourceDetailsPlugin },
            [],
            ResourceDetailsPlugin.reducers
        );

        const navbarConfig = {
            ...ResourceDetailsPlugin.ResourceDetailsPlugin.BrandNavbar,
            name: 'ResourceDetails',
            cfg: {
                resourceType: 'MAP'
            }
        };

        ReactDOM.render(<BrandNavbarComponent items={[navbarConfig]} />, document.getElementById('container'));
        const iconEl = document.querySelector('#ms-brand-navbar .glyphicon-details');
        expect(iconEl).toBeTruthy();
        expect(document.querySelector('#ms-brand-navbar').textContent).toContain('Test Map');

        Simulate.click(iconEl.closest('button'));
        expect(store.getState().resources?.showDetails).toBe(true);
        expect(store.getState().resources?.selectedResource?.id).toBe(1);
    });
});
