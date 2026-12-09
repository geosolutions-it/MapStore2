/*
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
*/
import React from 'react';

import ReactDOM from 'react-dom';
import Cookie from '../Cookie';
import expect from 'expect';

describe('Test for Cookie component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    // test DEFAULTS
    it('render with defaults', () => {
        const cmp = ReactDOM.render(<Cookie/>, document.getElementById("container"));
        expect(cmp).toExist();
        expect(document.body.querySelector('.mapstore-cookie-panel')).toNotExist();
    });

    it('render with show = true', () => {
        const cmp = ReactDOM.render(<Cookie show externalCookieUrl=""/>, document.getElementById("container"));
        expect(cmp).toExist();
        const panel = document.body.querySelector('.mapstore-cookie-panel');
        expect(panel).toExist();
        expect(panel.classList.contains('not-see-more')).toBe(true);
    });

    it('renders cookie panel into document.body via portal', () => {
        ReactDOM.render(<Cookie show/>, document.getElementById("container"));
        const panel = document.body.querySelector('.mapstore-cookie-panel');
        expect(panel).toExist();
        expect(panel.parentNode).toBe(document.body);
    });

    it('should render data-ms-id as html attribute on the native elements', () => {
        ReactDOM.render(<Cookie show/>, document.getElementById("container"));
        expect(document.body.querySelector('div[data-ms-id="cookie-overlay"]')).toExist();
        expect(document.body.querySelector('div[data-ms-id="cookie-banner-maintext"]')).toExist();
        expect(document.body.querySelector('button[data-ms-id="cookie-accept-button"]')).toExist();
        // without externalCookieUrl the privacy link is not rendered
        expect(document.body.querySelector('[data-ms-id="cookie-privacy-link"]')).toNotExist();
        // dataMsId on a native element would be rendered as the invalid attribute datamsid
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });

    it('should render data-ms-id as html attribute on the privacy link with externalCookieUrl', () => {
        ReactDOM.render(<Cookie show externalCookieUrl="http://localhost/privacy"/>, document.getElementById("container"));
        const link = document.body.querySelector('a[data-ms-id="cookie-privacy-link"]');
        expect(link).toExist();
        expect(link.getAttribute('href')).toBe('http://localhost/privacy');
        expect(link.querySelector('button[data-ms-id="cookie-privacy-text"]')).toExist();
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });

});
