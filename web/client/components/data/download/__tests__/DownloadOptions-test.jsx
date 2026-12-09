/*
 * Copyright 2022, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import { Simulate } from 'react-dom/test-utils';

import DownloadOptions from '../DownloadOptions';

describe('Test for DownloadOptions component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container" style="height:500px"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('render with defaults', () => {
        ReactDOM.render(<DownloadOptions />, document.getElementById("container"));
        expect(document.getElementsByTagName('form')[0]).toBeTruthy();
    });

    it('render service selector', () => {
        ReactDOM.render(<DownloadOptions wpsAvailable wfsAvailable service="wps" />, document.getElementById("container"));
        const form = document.getElementsByTagName('form')[0];
        const firstChild = form.querySelector('label');
        expect(firstChild.innerHTML).toBe('<span>layerdownload.downloadMode</span>');
        const selectorValueLabel = form.querySelector('.Select .Select-value-label');
        expect(selectorValueLabel.innerText).toBe('layerdownload.services.wps.title');
    });

    it('render service selector with WFS service', () => {
        ReactDOM.render(<DownloadOptions wpsAvailable wfsAvailable service="wfs" />, document.getElementById("container"));
        const form = document.getElementsByTagName('form')[0];
        const selectorValueLabel = form.querySelector('.Select .Select-value-label');
        expect(selectorValueLabel.innerText).toBe('layerdownload.services.wfs.title');
    });

    it('should not render service selector', () => {
        ReactDOM.render(<DownloadOptions wpsAvailable wfsAvailable={false} service="wps" />, document.getElementById("container"));
        const form = document.getElementsByTagName('form')[0];
        const selectors = form.querySelectorAll('.Select');
        expect(selectors.length).toBe(1);
    });
    it('should not render service selector if hideServiceSelector is true', () => {
        ReactDOM.render(<DownloadOptions wpsAvailable wfsAvailable hideServiceSelector service="wps" />, document.getElementById("container"));
        const form = document.getElementsByTagName('form')[0];
        const selectors = form.querySelectorAll('.Select');
        expect(selectors.length).toBe(1);
    });
    it('should update service when available', () => {
        const action = { onClearDownloadOptions: () => {} };
        const onClearDownloadOptionsSpy = expect.spyOn(action, 'onClearDownloadOptions');
        ReactDOM.render(<DownloadOptions service="wfs" defaultSelectedService="wps" onClearDownloadOptions={action.onClearDownloadOptions} />, document.getElementById("container"));
        expect(onClearDownloadOptionsSpy).toHaveBeenCalledWith('wfs');
    });
    it('should render data-ms-id as html attribute on the native inputs and buttons', () => {
        ReactDOM.render(<DownloadOptions />, document.getElementById("container"));
        // react-select forwards inputProps to the native input
        expect(document.querySelector('input[data-ms-id="layer-download-format"]')).toBeTruthy();
        const advancedToggle = document.querySelector('button[data-ms-id="layer-download-advanced-toggle"]');
        expect(advancedToggle).toBeTruthy();
        // the srs selector is rendered only when the advanced options are opened
        expect(document.querySelector('[data-ms-id="layer-download-srs"]')).toBe(null);
        Simulate.click(advancedToggle);
        expect(document.querySelector('input[data-ms-id="layer-download-srs"]')).toBeTruthy();
        // dataMsId on a native element would be rendered as the invalid attribute datamsid
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
});
