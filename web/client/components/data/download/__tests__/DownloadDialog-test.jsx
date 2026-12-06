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

import DownloadDialog from '../DownloadDialog';

describe('Test for DownloadDialog component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container" style="height:500px"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('render download options', () => {
        const selectedLayer =
        {
            type: 'wfs',
            visibility: true,
            id: 'mapstore:states__7',
            search: {
                url: 'http://u.r.l'
            }
        };
        ReactDOM.render(<DownloadDialog enabled service="wps" mapLayer={selectedLayer} />, document.getElementById("container"));
        const dialog = document.getElementById('mapstore-export');
        expect(dialog).toBeTruthy();
        expect(dialog.getElementsByTagName('form')[0]).toBeTruthy();
    });

    it('render download options with only "wps" available', () => {
        const selectedLayer =
        {
            type: 'wms',
            visibility: true,
            id: 'mapstore:states__7'
        };
        ReactDOM.render(<DownloadDialog enabled service="wps" wpsAvailable mapLayer={selectedLayer} />, document.getElementById("container"));
        const dialog = document.getElementById('mapstore-export');
        expect(dialog).toBeTruthy();
        expect(dialog.getElementsByTagName('form')[0]).toBeTruthy();
    });
    it('should not render service selector with true hideServiceSelector prop', () => {
        const selectedLayer = {
            type: 'wms',
            visibility: true,
            id: 'mapstore:states__7',
            search: {
                url: '/geoserver/wfs'
            }
        };
        ReactDOM.render(<DownloadDialog enabled service="wps" wpsAvailable mapLayer={selectedLayer} hideServiceSelector />, document.getElementById("container"));
        const dialog = document.getElementById('mapstore-export');
        expect(dialog).toBeTruthy();
        expect(dialog.getElementsByTagName('form')[0]).toBeTruthy();
        const selectors = dialog.querySelectorAll('.Select');
        expect(selectors.length).toBe(1);
    });
    it('should render serviceNotAvailable', (done) => {
        const selectedLayer = {
            type: 'wms',
            visibility: true,
            id: 'mapstore:states__7'
        };
        ReactDOM.render(<DownloadDialog enabled service="wps" wpsAvailable={false} mapLayer={selectedLayer} />, document.getElementById("container"));
        setTimeout(() => {
            const dialog = document.querySelector('.empty-state-container');
            expect(dialog).toBeTruthy();
            expect(dialog.textContent).toBe('layerdownload.noSupportedServiceFound');
            const button = document.querySelector('.download-button');
            expect(button).toBeFalsy();
            done();
        }, 0);
    });
    it('should render data-ms-id as html attribute on the native elements', () => {
        const selectedLayer = {
            type: 'wfs',
            visibility: true,
            id: 'mapstore:states__7',
            search: {
                url: 'http://u.r.l'
            }
        };
        ReactDOM.render(<DownloadDialog enabled service="wps" mapLayer={selectedLayer} />, document.getElementById("container"));
        const dialog = document.getElementById('mapstore-export');
        expect(dialog).toBeTruthy();
        // the custom Dialog component converts dataMsId into the data-ms-id attribute of its native div
        expect(dialog.getAttribute('data-ms-id')).toBe('layer-download-dialog');
        expect(dialog.querySelector('button[data-ms-id="layer-download-dialog-close"]')).toBeTruthy();
        expect(dialog.querySelector('button[data-ms-id="layer-download-submit"]')).toBeTruthy();
        expect(dialog.querySelector('input[data-ms-id="layer-download-format"]')).toBeTruthy();
        // dataMsId on a native element would be rendered as the invalid attribute datamsid
        expect(document.querySelectorAll('[datamsid]').length).toBe(0);
    });
});
