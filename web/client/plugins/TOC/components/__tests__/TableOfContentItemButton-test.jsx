/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import TableOfContentItemButton from '../TableOfContentItemButton';

describe('TableOfContentItemButton', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('should render a button with defaults', () => {
        ReactDOM.render(<TableOfContentItemButton />, document.getElementById("container"));
        expect(document.querySelector('button')).toBeTruthy();
        expect(document.querySelector('.btn')).toBeTruthy();
        expect(document.querySelector('li')).toBeFalsy();
    });
    it('should render a button with contextMenu prop', () => {
        ReactDOM.render(<TableOfContentItemButton contextMenu />, document.getElementById("container"));
        expect(document.querySelector('button')).toBeTruthy();
        expect(document.querySelector('.btn')).toBeFalsy();
        expect(document.querySelector('li')).toBeFalsy();
    });
    it('should render a menu item with menuItem prop', () => {
        ReactDOM.render(<TableOfContentItemButton menuItem />, document.getElementById("container"));
        expect(document.querySelector('button')).toBeFalsy();
        expect(document.querySelector('.btn')).toBeFalsy();
        expect(document.querySelector('li')).toBeTruthy();
    });
    it('sets data-ms-id on the default button', () => {
        ReactDOM.render(<TableOfContentItemButton glyph="trash" dataMsId="toc-test" />, document.getElementById("container"));
        const node = document.querySelector('[data-ms-id="toc-test"]');
        expect(node).toExist();
        expect(node.tagName).toBe('BUTTON');
        expect(node.classList.contains('btn')).toBe(true);
    });
    it('sets data-ms-id on the contextMenu button', () => {
        ReactDOM.render(<TableOfContentItemButton contextMenu dataMsId="toc-test" />, document.getElementById("container"));
        const node = document.querySelector('[data-ms-id="toc-test"]');
        expect(node).toExist();
        expect(node.tagName).toBe('BUTTON');
        expect(node.classList.contains('btn')).toBe(false);
    });
    it('sets data-ms-id on the menu item', () => {
        ReactDOM.render(<TableOfContentItemButton menuItem dataMsId="toc-test" />, document.getElementById("container"));
        const node = document.querySelector('[data-ms-id="toc-test"]');
        expect(node).toExist();
        expect(node.closest('li')).toExist();
    });
});
