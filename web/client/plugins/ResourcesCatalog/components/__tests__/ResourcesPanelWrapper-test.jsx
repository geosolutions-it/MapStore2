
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
import ResourcesPanelWrapper from '../ResourcesPanelWrapper';

describe('ResourcesPanelWrapper component', () => {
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
        ReactDOM.render(<ResourcesPanelWrapper />, document.getElementById('container'));
        const container = document.getElementById('container');
        expect(container.children.length).toBe(0);
    });
    it('should render dataMsId as data-ms-id attribute of the panel', () => {
        ReactDOM.render(<ResourcesPanelWrapper enabled show dataMsId="resource-panel"><span id="content">content</span></ResourcesPanelWrapper>, document.getElementById('container'));
        const panel = document.querySelector('[data-ms-id="resource-panel"]');
        expect(panel).toBeTruthy();
        expect(panel.classList.contains('ms-main-colors')).toBe(true);
        expect(panel.querySelector('#content')).toBeTruthy();
        expect(document.querySelector('[datamsid]')).toBeFalsy();
    });
    it('should not render data-ms-id attribute without dataMsId', () => {
        ReactDOM.render(<ResourcesPanelWrapper enabled show><span id="content">content</span></ResourcesPanelWrapper>, document.getElementById('container'));
        expect(document.querySelector('#content')).toBeTruthy();
        expect(document.querySelector('[data-ms-id]')).toBeFalsy();
    });
});
