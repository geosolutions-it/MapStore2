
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
import ResourceStatus from '../ResourceStatus';

describe('ResourceStatus component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should not render with default', () => {
        ReactDOM.render(<ResourceStatus />, document.getElementById('container'));
        const container = document.getElementById('container');
        expect(container.children.length).toBe(0);
    });
    it('should render item.dataMsId as data-ms-id attribute of icon items', () => {
        ReactDOM.render(<ResourceStatus statusItems={[{ type: 'icon', glyph: 'heart', dataMsId: 'resource-status-icon' }]} />, document.getElementById('container'));
        const icon = document.querySelector('[data-ms-id="resource-status-icon"]');
        expect(icon).toBeTruthy();
        expect(icon.querySelector('.glyphicon-heart')).toBeTruthy();
        expect(document.querySelector('[datamsid]')).toBe(null);
    });
});
