/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import PrivacyPanel from '../PrivacyPanel';
import Localized from '../../I18N/Localized';

const messages = {privacySettings: {settings: 'Privacy settings'}};
const config = {
    enabled: true,
    categories: [{ id: 'statistics', description: { 'en-US': 'Statistics tools' } }],
    links: { privacy: 'https://example.com/privacy' }
};

describe('PrivacyPanel', () => {
    const render = props => ReactDOM.render(
        <Localized locale="en-US" messages={messages}>
            <PrivacyPanel config={config} locale="en-US" onShow={() => {}} onSave={() => {}} {...props}/>
        </Localized>, document.getElementById('container'));
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('sets data-ms-id on the open button', () => {
        render({ hasPrivacyAccess: false, show: false });
        expect(document.body.querySelector('[data-ms-id="privacy-settings"]')).toExist();
        expect(document.body.querySelector('[data-ms-id="privacy-panel"]')).toNotExist();
    });
    it('hides the open button with privacy access', () => {
        render({ hasPrivacyAccess: true, show: false });
        expect(document.body.querySelector('[data-ms-id="privacy-settings"]')).toNotExist();
    });
    it('sets data-ms-id on the panel controls', () => {
        render({ hasPrivacyAccess: true, show: true });
        expect(document.body.querySelector('[data-ms-id="privacy-panel"]')).toExist();
        expect(document.body.querySelector('[data-ms-id="privacy-close"]')).toExist();
        expect(document.body.querySelector('[data-ms-id="privacy-accept"]')).toExist();
        expect(document.body.querySelector('[data-ms-id="privacy-reject"]')).toExist();
        const category = document.body.querySelector('[data-ms-id="privacy-category-statistics"]');
        expect(category).toExist();
        expect(category.getAttribute('type')).toBe('checkbox');
        expect(document.body.querySelector('[data-ms-id="privacy-category-functional"]')).toNotExist();
        const link = document.body.querySelector('[data-ms-id="privacy-link-privacy"]');
        expect(link).toExist();
        expect(link.getAttribute('href')).toBe('https://example.com/privacy');
        expect(document.body.querySelector('[data-ms-id="privacy-link-cookie"]')).toNotExist();
    });
});
