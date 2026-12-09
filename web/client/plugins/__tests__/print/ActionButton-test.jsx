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
import { ActionButton } from '../../print/ActionButton';

describe('Print ActionButton', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should render data-ms-id as html attribute on the native button', () => {
        ReactDOM.render(<ActionButton
            actionConfig={{ glyph: 'print' }}
            actions={{ print: () => {} }}
            action="print"
            enabled="!loading"
            text="print.submit"
        />, document.getElementById('container'));
        const button = document.querySelector('button[data-ms-id="print-submit"]');
        expect(button).toBeTruthy();
        expect(button.disabled).toBe(false);
        // dataMsId on a native element would be rendered as the invalid attribute datamsid
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
    it('should keep data-ms-id on the native button while it is disabled', () => {
        ReactDOM.render(<ActionButton
            actionConfig={{ glyph: 'print' }}
            actions={{ print: () => {} }}
            action="print"
            enabled="!loading"
            loading
            text="print.submit"
        />, document.getElementById('container'));
        const button = document.querySelector('button[data-ms-id="print-submit"]');
        expect(button).toBeTruthy();
        expect(button.disabled).toBe(true);
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
});
