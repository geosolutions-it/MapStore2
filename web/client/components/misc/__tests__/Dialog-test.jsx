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
import Dialog from '../Dialog';

describe('Dialog component', () => {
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
        ReactDOM.render(<Dialog id="test-dialog">
            <span role="header">header</span>
            <span role="body">body</span>
        </Dialog>, document.getElementById('container'));
        const dialog = document.getElementById('test-dialog');
        expect(dialog).toBeTruthy();
        expect(dialog.querySelector('.modal-header').textContent).toBe('header');
        expect(dialog.querySelector('.modal-body').textContent).toBe('body');
    });
    describe('data-ms-id', () => {
        it('should render dataMsId as data-ms-id attribute on the native div of a draggable dialog', () => {
            ReactDOM.render(<Dialog id="test-dialog" dataMsId="test-dialog-ms-id">
                <span role="body">body</span>
            </Dialog>, document.getElementById('container'));
            const dialog = document.querySelector('div[data-ms-id="test-dialog-ms-id"]');
            expect(dialog).toBeTruthy();
            expect(dialog.id).toBe('test-dialog');
            // dataMsId on a native element would be rendered as the invalid attribute datamsid
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
        it('should render dataMsId as data-ms-id attribute on the native div of a modal dialog', () => {
            ReactDOM.render(<Dialog id="test-dialog" dataMsId="test-dialog-ms-id" modal draggable={false}>
                <span role="body">body</span>
            </Dialog>, document.getElementById('container'));
            const dialog = document.querySelector('.modal > div[data-ms-id="test-dialog-ms-id"]');
            expect(dialog).toBeTruthy();
            expect(dialog.id).toBe('test-dialog');
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
        it('should not render data-ms-id without dataMsId', () => {
            ReactDOM.render(<Dialog id="test-dialog">
                <span role="body">body</span>
            </Dialog>, document.getElementById('container'));
            expect(document.getElementById('test-dialog')).toBeTruthy();
            expect(document.querySelector('[data-ms-id]')).toBe(null);
            expect(document.querySelectorAll('[datamsid]').length).toBe(0);
        });
    });
});
