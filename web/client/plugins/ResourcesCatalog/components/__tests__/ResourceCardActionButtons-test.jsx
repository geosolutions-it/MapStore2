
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
import ResourceCardActionButtons from '../ResourceCardActionButtons';

describe('ResourceCardActionButtons component', () => {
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
        ReactDOM.render(<ResourceCardActionButtons />, document.getElementById('container'));
        const resourceCardActionButtons = document.querySelector('.ms-resource-card-action-buttons');
        expect(resourceCardActionButtons).toBeTruthy();
    });
    describe('data-ms-id', () => {
        // custom components receive the camelCase dataMsId prop and the injected component renders the html attribute
        const Option = ({ component: Component, cardMsIdPrefix }) =>
            <Component dataMsId={cardMsIdPrefix ? `${cardMsIdPrefix}-option` : undefined} labelId="option" />;
        it('should render data-ms-id as html attribute on the toggle and on the menu items', () => {
            ReactDOM.render(<ResourceCardActionButtons
                resource={{ id: 7 }}
                cardMsIdPrefix="resource-card-7"
                options={[{ name: 'option', Component: Option }]}
            />, document.getElementById('container'));
            expect(document.querySelector('button[data-ms-id="resource-card-7-actions"]')).toBeTruthy();
            expect(document.querySelector('.ms-card-dropdown li a[data-ms-id="resource-card-7-option"]')).toBeTruthy();
            // dataMsId on a native element would be rendered as the invalid attribute datamsid
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
        it('should not render data-ms-id without cardMsIdPrefix', () => {
            ReactDOM.render(<ResourceCardActionButtons
                resource={{ id: 7 }}
                options={[{ name: 'option', Component: Option }]}
            />, document.getElementById('container'));
            expect(document.querySelector('.ms-card-dropdown li a')).toBeTruthy();
            expect(document.querySelector('[data-ms-id]')).toBe(null);
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
    });
});
