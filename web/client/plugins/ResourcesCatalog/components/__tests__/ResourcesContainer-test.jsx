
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
    it('should render data-ms-id on cards', () => {
        ReactDOM.render(<ResourcesContainer
            cardLayoutStyle="grid"
            resources={[{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { name: 'C' }]}
        />, document.getElementById('container'));
        const container = document.getElementById('container');
        const cards = container.querySelectorAll('.ms-resources-container-grid > li');
        expect(cards.length).toBe(3);
        expect(cards[0].getAttribute('data-ms-id')).toBe('resource-card-1');
        expect(cards[1].getAttribute('data-ms-id')).toBe('resource-card-2');
        expect(cards[2].getAttribute('data-ms-id')).toNotExist();
        expect(container.querySelector('[data-ms-id="resource-card-undefined"]')).toNotExist();
    });
});
