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

import LanguagePlugin from '../Language';
import SidebarMenuPlugin from '../SidebarMenu';
import BrandNavbarPlugin from '../ResourcesCatalog/BrandNavbar';
import { getPluginForTest } from './pluginsTestUtils';

const defaultLocaleState = { current: 'en-US' };
const mockLocaleReducer = (state = defaultLocaleState) => state;

describe('LanguagePlugin integration and rendering', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('renders a dropdown selector by default', () => {
        const { Plugin: LanguageComponent } = getPluginForTest(
            LanguagePlugin,
            { locale: defaultLocaleState },
            undefined,
            [],
            { locale: mockLocaleReducer }
        );
        ReactDOM.render(<LanguageComponent />, document.getElementById('container'));

        const rootElement = document.querySelector('.mapstore-langselector');
        expect(rootElement).toBeTruthy();
        expect(document.getElementById('mapstore-langselector')).toBeTruthy();

        const options = document.querySelectorAll('.mapstore-langselector .dropdown-menu li');
        expect(options.length).toBeGreaterThan(0);
    });

    it('displays a button group when the dropdown prop is disabled', () => {
        const { Plugin: LanguageComponent } = getPluginForTest(
            LanguagePlugin,
            { locale: defaultLocaleState },
            undefined,
            [],
            { locale: mockLocaleReducer }
        );
        ReactDOM.render(<LanguageComponent dropdown={false} />, document.getElementById('container'));

        const btnGroupEl = document.querySelector('#mapstore-langselector.btn-group');
        expect(btnGroupEl).toBeTruthy();
    });

    it('exposes valid container configurations and priorities for OmniBar, SidebarMenu, and BrandNavbar', () => {
        const pluginConfig = LanguagePlugin.LanguagePlugin;
        expect(pluginConfig.OmniBar).toBeTruthy();
        expect(pluginConfig.SidebarMenu).toBeTruthy();
        expect(pluginConfig.BrandNavbar).toBeTruthy();

        expect(pluginConfig.SidebarMenu.priority).toBeGreaterThan(pluginConfig.OmniBar.priority);
        expect(pluginConfig.BrandNavbar.priority).toBeGreaterThan(pluginConfig.OmniBar.priority);
    });

    it('mounts properly inside SidebarMenu', () => {
        const mountNode = document.getElementById('container');
        mountNode.style.height = '600px';

        const { Plugin: SidebarMenuComponent } = getPluginForTest(
            SidebarMenuPlugin,
            { locale: defaultLocaleState },
            { LanguagePlugin },
            [],
            { locale: mockLocaleReducer }
        );

        const menuEntry = {
            ...LanguagePlugin.LanguagePlugin.SidebarMenu,
            plugin: LanguagePlugin.LanguagePlugin
        };
        ReactDOM.render(<SidebarMenuComponent items={[menuEntry]} />, mountNode);

        expect(document.querySelector('#mapstore-sidebar-menu .mapstore-langselector')).toBeTruthy();
    });

    it('mounts properly inside BrandNavbar', () => {
        const { Plugin: BrandNavbarComponent } = getPluginForTest(
            BrandNavbarPlugin,
            { locale: defaultLocaleState },
            { LanguagePlugin },
            [],
            { locale: mockLocaleReducer }
        );

        const navbarEntry = {
            ...LanguagePlugin.LanguagePlugin.BrandNavbar,
            name: 'Language',
            Component: LanguagePlugin.LanguagePlugin
        };
        ReactDOM.render(<BrandNavbarComponent items={[navbarEntry]} />, document.getElementById('container'));

        expect(document.querySelector('#ms-brand-navbar .mapstore-langselector')).toBeTruthy();
    });
});
