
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
import ResourcesContainer from '../ResourcesContainer';
import Favorites from '../../containers/Favorites';

describe('ResourcesContainer component', () => {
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
        ReactDOM.render(<ResourcesContainer />, document.getElementById('container'));
        const resourcesContainer = document.querySelector('.ms-resources-container');
        expect(resourcesContainer).toBeTruthy();
    });
    describe('data-ms-id', () => {
        const getResource = (id) => ({
            id,
            '@extras': {
                info: {
                    viewerUrl: `#/viewer/${id}`
                }
            }
        });
        // the favorites button is a custom component that receives the camelCase dataMsId prop
        // and the component injected by the card renders the html attribute
        const FavoritesButton = (props) => <Favorites {...props} user={{ id: '10' }} />;
        it('should render data-ms-id as html attribute on the list items and on the cards', () => {
            ReactDOM.render(<ResourcesContainer
                resources={[getResource(7), getResource(8)]}
                cardLayoutStyle="list"
            />, document.getElementById('container'));
            expect(document.querySelectorAll('ul > li[data-ms-id]').length).toBe(2);
            expect(document.querySelector('li[data-ms-id="resource-card-7"] a[data-ms-id="resource-card-7-link"]')).toBeTruthy();
            expect(document.querySelector('li[data-ms-id="resource-card-8"] a[data-ms-id="resource-card-8-link"]')).toBeTruthy();
            // dataMsId on a native element would be rendered as the invalid attribute datamsid
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
        it('should render the data-ms-id of the card buttons and options on the native elements', () => {
            ReactDOM.render(<ResourcesContainer
                resources={[getResource(7)]}
                cardLayoutStyle="grid"
                metadata={[{ target: 'header' }]}
                cardButtons={[{ name: 'favorites', Component: FavoritesButton }]}
                cardOptions={[{ name: 'favorites-option', Component: FavoritesButton }]}
            />, document.getElementById('container'));
            expect(document.querySelector('li[data-ms-id="resource-card-7"] a[data-ms-id="resource-card-7-link"]')).toBeTruthy();
            expect(document.querySelector('.ms-resource-card-buttons button[data-ms-id="resource-card-7-favorite"]')).toBeTruthy();
            expect(document.querySelector('button[data-ms-id="resource-card-7-actions"]')).toBeTruthy();
            expect(document.querySelector('.ms-card-dropdown li a[data-ms-id="resource-card-7-favorite"]')).toBeTruthy();
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
    });
});
