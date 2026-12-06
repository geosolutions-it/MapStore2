/*
 * Copyright 2018, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import {DragDropContext as dragDropContext} from 'react-dnd';
import testBackend from 'react-dnd-test-backend';
import ReactDOM from 'react-dom';

import TextOptionsComp from '../TextOptions';

const TextOptions = dragDropContext(testBackend)(TextOptionsComp);
describe('TextOptions component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('TextOptions rendering', () => {
        // mock data for Text Editor
        const data = { title: "Test Title", text: "Test Description / Text" };
        ReactDOM.render(<TextOptions data={{ data }} />, document.getElementById("container"));
        const container = document.getElementById('container');
        expect(container).toExist();
    });
    it('should render data-ms-id as html attribute on the native elements', () => {
        ReactDOM.render(<TextOptions data={{ title: "Test Title", text: "Test Description / Text" }} />, document.getElementById("container"));
        const titleInput = document.querySelector('input[data-ms-id="widget-text-title"]');
        expect(titleInput).toExist();
        expect(titleInput.value).toBe("Test Title");
        expect(document.querySelector('div[data-ms-id="widget-text-description"]')).toExist();
        // dataMsId on a native element would be rendered as the invalid attribute datamsid
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
});
