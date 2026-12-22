/**
* Copyright 2025, GeoSolutions Sas.
* All rights reserved.
*
* This source code is licensed under the BSD-style license found in the
* LICENSE file in the root directory of this source tree.
*/

import expect from 'expect';

import {
    downloadLayerSelector,
    downloadPropertyNamesSelector,
    exportLayerSelector,
    wfsFilterSelector
} from '../layerdownload';

const DEFAULT_FILTER = {
    featureTypeName: "ws:layer",
    filterType: 'OGC',
    ogcVersion: '1.1.0'
};

describe('Test layers selectors', () => {
    it('test downloadLayerSelector', () => {
        let layer = downloadLayerSelector({layerdownload: {downloadLayer: {id: "ws:layer_1"}}});
        expect(layer).toExist();
        expect(layer).toEqual({id: "ws:layer_1"});
    });
    describe('exportLayerSelector', () => {
        const selectedLayers = {flat: [{id: 'selected', name: 'ws:selected'}], selected: ['selected']};
        it('returns the layer passed by the caller, also when another layer is selected', () => {
            expect(exportLayerSelector({
                layers: selectedLayers,
                layerdownload: {downloadLayer: {id: 'requested', name: 'ws:layer'}}
            })).toEqual({id: 'requested', name: 'ws:layer'});
        });
        it('returns the selected layer when the caller passed none', () => {
            expect(exportLayerSelector({layers: selectedLayers})).toEqual({id: 'selected', name: 'ws:selected'});
        });
    });
    describe('wfsFilterSelector', () => {
        it('returns the whole layer when the caller passed no filter', () => {
            expect(wfsFilterSelector({
                layerdownload: {downloadLayer: {name: "ws:layer"}, downloadRequest: null}
            })).toEqual(DEFAULT_FILTER);
        });
        it('returns the filter passed by the caller, completed with the type name', () => {
            const interactionFilter = { format: "logic", logic: "OR", filters: [{ format: "cql", body: "year >= 2000" }] };
            const filterObj = {
                filterFields: [{attribute: "NAME", operator: "ilike", value: "a", type: "string", groupId: 1}],
                filters: [interactionFilter]
            };
            expect(wfsFilterSelector({
                layerdownload: {downloadLayer: {name: "ws:layer"}, downloadRequest: {filterObj}}
            })).toEqual({...DEFAULT_FILTER, ...filterObj});
        });
        it('keeps the type name and version of the filter passed by the caller', () => {
            const filterObj = {featureTypeName: "ws:other", ogcVersion: '2.0.0', filterFields: []};
            expect(wfsFilterSelector({
                layerdownload: {downloadLayer: {name: "ws:layer"}, downloadRequest: {filterObj}}
            })).toEqual({featureTypeName: "ws:other", filterType: 'OGC', ogcVersion: '2.0.0', filterFields: []});
        });
        it('does not use the filter of the attribute table when the caller passed none', () => {
            expect(wfsFilterSelector({
                featuregrid: {open: true},
                query: {filterObj: {featureTypeName: "ws:grid", filterFields: [{attribute: "A", value: 1}]}},
                layerdownload: {downloadLayer: {name: "ws:layer"}}
            })).toEqual(DEFAULT_FILTER);
        });
        it('returns null when there is no layer to export', () => {
            expect(wfsFilterSelector({layerdownload: {}})).toBe(null);
        });
    });
    describe('downloadPropertyNamesSelector', () => {
        it('returns the attributes passed by the caller', () => {
            expect(downloadPropertyNamesSelector({
                layerdownload: {downloadRequest: {propertyNames: ["A", "B"]}}
            })).toEqual(["A", "B"]);
        });
        it('returns undefined, to export all the attributes, when the caller passed none', () => {
            expect(downloadPropertyNamesSelector({layerdownload: {downloadRequest: null}})).toBe(undefined);
        });
    });
});
