/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import timeSeries, { DEFAULT_STATE } from '../timeSeries';
import {
    clearTimeSeries,
    ncWmsProbed,
    selectTimeSeriesLayer,
    setLoading,
    setPoint,
    tearDown,
    timeSeriesError,
    timeSeriesLoaded
} from '../../actions/timeSeries';

describe('timeSeries reducer', () => {
    it('returns initial state', () => {
        expect(timeSeries(undefined, { type: 'UNKNOWN' })).toEqual(DEFAULT_STATE);
    });

    it('returns existing state on unhandled action', () => {
        const customState = { ...DEFAULT_STATE, selectedLayerId: 'layer_1' };
        expect(timeSeries(customState, { type: 'UNHANDLED_ACTION' })).toBe(customState);
    });

    it('NCWMS_PROBED: records server probe results and preserves existing probes', () => {
        let state = timeSeries(DEFAULT_STATE, ncWmsProbed('http://localhost:8008/geoserver/wms', true));
        expect(state.probes).toEqual({ 'http://localhost:8008/geoserver/wms': true });

        state = timeSeries(state, ncWmsProbed('http://other.org/wms', false));
        expect(state.probes).toEqual({
            'http://localhost:8008/geoserver/wms': true,
            'http://other.org/wms': false
        });
    });

    it('SELECT_LAYER: updates selectedLayerId and clears existing error', () => {
        const stateWithError = { ...DEFAULT_STATE, error: { message: 'previous error' } };
        const state = timeSeries(stateWithError, selectTimeSeriesLayer('airtemp'));
        expect(state.selectedLayerId).toBe('airtemp');
        expect(state.error).toBe(null);
    });

    it('SET_POINT: updates point and clears existing error', () => {
        const stateWithError = { ...DEFAULT_STATE, error: { message: 'previous error' } };
        const pt = { latlng: { lat: 43.5, lng: 11.2 } };
        const state = timeSeries(stateWithError, setPoint(pt));
        expect(state.point).toEqual(pt);
        expect(state.error).toBe(null);
    });

    it('LOADING: toggles loading flag', () => {
        let state = timeSeries(DEFAULT_STATE, setLoading(true));
        expect(state.loading).toBe(true);

        state = timeSeries(state, setLoading(false));
        expect(state.loading).toBe(false);
    });

    it('TIME_SERIES_LOADED: stores result, resets loading, and clears previous error', () => {
        const stateWithLoadingAndError = {
            ...DEFAULT_STATE,
            loading: true,
            error: { message: 'failed query' }
        };
        const sampleResult = { rows: [{ time: '2024-01-01T00:00:00Z', value: 5.72 }] };
        const state = timeSeries(stateWithLoadingAndError, timeSeriesLoaded(sampleResult));
        expect(state.loading).toBe(false);
        expect(state.result).toEqual(sampleResult);
        expect(state.error).toBe(null);
    });

    it('TIME_SERIES_ERROR: stores error, resets loading, and clears previous result', () => {
        const stateWithLoadingAndResult = {
            ...DEFAULT_STATE,
            loading: true,
            result: { rows: [{ time: '2024-01-01T00:00:00Z', value: 5.72 }] }
        };
        const state = timeSeries(stateWithLoadingAndResult, timeSeriesError({ message: 'network timeout' }));
        expect(state.loading).toBe(false);
        expect(state.error).toEqual({ message: 'network timeout' });
        expect(state.result).toBe(null);
    });

    it('CLEAR_TIME_SERIES: clears point, result, and error', () => {
        const populatedState = {
            ...DEFAULT_STATE,
            point: { latlng: { lat: 43.5, lng: 11.2 } },
            result: { rows: [] },
            error: { message: 'error' }
        };
        const state = timeSeries(populatedState, clearTimeSeries());
        expect(state.point).toBe(null);
        expect(state.result).toBe(null);
        expect(state.error).toBe(null);
    });

    it('TEAR_DOWN: resets all state back to initial while preserving cached probes', () => {
        const activeState = {
            loading: true,
            selectedLayerId: 'airtemp',
            point: { latlng: { lat: 43.5, lng: 11.2 } },
            probes: { 'http://localhost:8008/geoserver/wms': true },
            result: { rows: [] },
            error: { message: 'err' }
        };
        const state = timeSeries(activeState, tearDown());
        expect(state.loading).toBe(false);
        expect(state.selectedLayerId).toBe(null);
        expect(state.point).toBe(null);
        expect(state.result).toBe(null);
        expect(state.error).toBe(null);
        expect(state.probes).toEqual({ 'http://localhost:8008/geoserver/wms': true });
    });
});
