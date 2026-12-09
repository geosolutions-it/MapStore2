
/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import ResourceCard from '../ResourceCard';

describe('ResourceCard component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should render with default', () => {
        ReactDOM.render(<ResourceCard />, document.getElementById('container'));
        const resourceCard = document.querySelector('.ms-resource-card');
        expect(resourceCard).toBeTruthy();
    });
    describe('data-ms-id', () => {
        const resource = {
            id: 7,
            '@extras': {
                info: {
                    viewerUrl: '#/viewer/7',
                    icon: { glyph: 'map' }
                }
            }
        };
        // custom components receive the camelCase dataMsId prop and the component injected by the card renders the html attribute
        const getCustomComponent = (suffix) => ({ component: Component, cardMsIdPrefix }) =>
            <Component dataMsId={cardMsIdPrefix ? `${cardMsIdPrefix}-${suffix}` : undefined} glyph="heart" labelId="custom" />;
        it('should render data-ms-id as html attribute on the native elements of a grid card', () => {
            ReactDOM.render(<ResourceCard
                data={resource}
                layoutCardsStyle="grid"
                metadata={[{ target: 'header' }]}
                buttons={[{ name: 'custom', Component: getCustomComponent('button') }]}
            />, document.getElementById('container'));
            const link = document.querySelector('a[data-ms-id="resource-card-7-link"]');
            expect(link).toBeTruthy();
            expect(link.getAttribute('href')).toBe('#/viewer/7');
            expect(document.querySelector('.ms-text[data-ms-id="resource-card-7-title"]')).toBeTruthy();
            expect(document.querySelector('.ms-resource-card-buttons button[data-ms-id="resource-card-7-button"]')).toBeTruthy();
            // dataMsId on a native element would be rendered as the invalid attribute datamsid
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
        it('should render data-ms-id as html attribute on the native elements of a list card', () => {
            ReactDOM.render(<ResourceCard
                data={resource}
                layoutCardsStyle="list"
                buttons={[{ name: 'custom', Component: getCustomComponent('button') }]}
                options={[{ name: 'option', Component: getCustomComponent('option') }]}
            />, document.getElementById('container'));
            expect(document.querySelector('a[data-ms-id="resource-card-7-link"]')).toBeTruthy();
            expect(document.querySelector('button[data-ms-id="resource-card-7-actions"]')).toBeTruthy();
            // in the list layout the buttons are moved inside the dropdown menu
            expect(document.querySelector('.ms-card-dropdown li a[data-ms-id="resource-card-7-button"]')).toBeTruthy();
            expect(document.querySelector('.ms-card-dropdown li a[data-ms-id="resource-card-7-option"]')).toBeTruthy();
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
        it('should not render data-ms-id without resource id', () => {
            ReactDOM.render(<ResourceCard
                data={{ '@extras': { info: { viewerUrl: '#/viewer' } } }}
                layoutCardsStyle="grid"
                metadata={[{ target: 'header' }]}
                buttons={[{ name: 'custom', Component: getCustomComponent('button') }]}
                options={[{ name: 'option', Component: getCustomComponent('option') }]}
            />, document.getElementById('container'));
            expect(document.querySelector('a[href="#/viewer"]')).toBeTruthy();
            expect(document.querySelector('.ms-resource-card-buttons button')).toBeTruthy();
            expect(document.querySelector('.ms-card-dropdown li a')).toBeTruthy();
            expect(document.querySelector('[data-ms-id]')).toBe(null);
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
    });
});
