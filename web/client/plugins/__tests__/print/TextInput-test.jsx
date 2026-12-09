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
import { TextInput } from '../../print/TextInput';

describe('Print TextInput', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should render data-ms-id as html attribute on the native input', () => {
        ReactDOM.render(<TextInput
            property="extra"
            spec={{ params: { extra: 'value' } }}
            actions={{ addParameter: () => {} }}
            onChangeParameter={() => {}}
        />, document.getElementById('container'));
        const input = document.querySelector('input[data-ms-id="print-extra"]');
        expect(input).toBeTruthy();
        expect(input.value).toBe('value');
        // dataMsId on a native element would be rendered as the invalid attribute datamsid
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
    it('should render data-ms-id as html attribute on the native textarea', () => {
        ReactDOM.render(<TextInput
            property="notes"
            type="textarea"
            spec={{ params: { notes: 'value' } }}
            actions={{ addParameter: () => {} }}
            onChangeParameter={() => {}}
        />, document.getElementById('container'));
        const textarea = document.querySelector('textarea[data-ms-id="print-notes"]');
        expect(textarea).toBeTruthy();
        expect(textarea.value).toBe('value');
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
});
