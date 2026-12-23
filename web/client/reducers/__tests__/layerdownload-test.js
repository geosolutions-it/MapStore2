/*
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import {
    onDownloadOptionChange,
    downloadFeatures,
    onDownloadFinished,
    onFormatOptionsFetch,
    updateFormats,
    setWPSAvailability,
    setDownloadRequest
} from '../../actions/layerdownload';
import {
    download
} from '../../actions/layers';

import layerdownload from '../layerdownload';
import expect from 'expect';

describe('Test the layerdownload reducer', () => {
    it('download', () => {
        const state = layerdownload({}, download({layerId: "id"}));
        expect(state.downloadLayer.layerId).toBe("id");
        expect(state.downloadRequest).toBe(null);
    });
    it('download with a request replaces the request of a previous download', () => {
        const request = {filterObj: {filterFields: []}, propertyNames: ["A"]};
        const first = layerdownload({}, download({name: "ws:first"}, request));
        expect(first.downloadLayer).toEqual({name: "ws:first"});
        expect(first.downloadRequest).toEqual(request);
        const second = layerdownload(first, download({name: "ws:second"}));
        expect(second.downloadLayer).toEqual({name: "ws:second"});
        expect(second.downloadRequest).toBe(null);
    });
    it('setDownloadRequest', () => {
        const request = {filterObj: {featureTypeName: "ws:layer"}, propertyNames: ["B"]};
        const state = layerdownload({downloadLayer: {name: "ws:old"}, downloadRequest: {propertyNames: ["A"]}}, setDownloadRequest({name: "ws:layer"}, request));
        expect(state.downloadLayer).toEqual({name: "ws:layer"});
        expect(state.downloadRequest).toEqual(request);
        const cleared = layerdownload(state, setDownloadRequest());
        expect(cleared.downloadLayer).toBe(undefined);
        expect(cleared.downloadRequest).toBe(null);
    });
    it('downloadFeatures', () => {
        const state = layerdownload({}, downloadFeatures());
        expect(state.loading).toBe(true);
    });
    it('onDownloadOptionChange', () => {
        const state = layerdownload({}, onDownloadOptionChange("selectedFormat", "csv"));
        expect(state.downloadOptions).toExist();
        expect(state.downloadOptions.selectedFormat).toBe("csv");
    });
    it('onDownloadFinished', () => {
        const state = layerdownload({loading: true}, onDownloadFinished());
        expect(state.loading).toBe(false);
    });
    it('setWPSAvailability', () => {
        const state = layerdownload({wpsAvailable: false}, setWPSAvailability(true));
        expect(state.wpsAvailable).toBe(true);
    });
    it('onFormatOptionsFetch', () => {
        const state = layerdownload({formatsLoading: false, wfsFormats: [{name: "CSV", label: "CSV"}, {name: "SHAPE-FILE", label: "SHAPE-FILE"}]}, onFormatOptionsFetch());
        expect(state.formatsLoading).toBe(true);
        expect(state.wfsFormats).toEqual([]);
    });
    it('updateFormats', () => {
        const state = layerdownload({formatsLoading: true}, updateFormats());
        expect(state.formatsLoading).toBe(false);
    });

});
