/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import {
    SETUP,
    TEAR_DOWN,
    NCWMS_PROBED,
    SELECT_LAYER,
    SET_POINT,
    QUERY_TIME_SERIES,
    TIME_SERIES_LOADED,
    TIME_SERIES_ERROR,
    LOADING,
    CLEAR_TIME_SERIES,
    setup,
    tearDown,
    toggleTimeSeriesTool,
    closeDock,
    ncWmsProbed,
    selectTimeSeriesLayer,
    setPoint,
    queryTimeSeries,
    timeSeriesLoaded,
    timeSeriesError,
    setLoading,
    clearTimeSeries
} from '../timeSeries';
import { SET_CONTROL_PROPERTY, TOGGLE_CONTROL } from '../../../../actions/controls';
import { CONTROL_NAME } from '../../constants';

describe('TimeSeries actions', () => {
    it('setup creates SETUP action', () => {
        expect(setup()).toEqual({ type: SETUP });
    });

    it('tearDown creates TEAR_DOWN action', () => {
        expect(tearDown()).toEqual({ type: TEAR_DOWN });
    });

    it('toggleTimeSeriesTool dispatches toggleControl with CONTROL_NAME', () => {
        expect(toggleTimeSeriesTool()).toEqual({
            type: TOGGLE_CONTROL,
            control: CONTROL_NAME,
            property: null
        });
    });

    it('closeDock dispatches SET_CONTROL_PROPERTY with enabled false', () => {
        expect(closeDock()).toEqual({
            type: SET_CONTROL_PROPERTY,
            control: CONTROL_NAME,
            property: 'enabled',
            value: false
        });
    });

    it('ncWmsProbed creates NCWMS_PROBED action', () => {
        expect(ncWmsProbed('http://example.com/wms', true)).toEqual({
            type: NCWMS_PROBED,
            url: 'http://example.com/wms',
            supported: true
        });
    });

    it('selectTimeSeriesLayer creates SELECT_LAYER action', () => {
        expect(selectTimeSeriesLayer('layer-1')).toEqual({
            type: SELECT_LAYER,
            layerId: 'layer-1'
        });
    });

    it('setPoint creates SET_POINT action', () => {
        const point = { latlng: { lat: 45, lng: 9 } };
        expect(setPoint(point)).toEqual({
            type: SET_POINT,
            point
        });
    });

    it('queryTimeSeries creates QUERY_TIME_SERIES action with point payload', () => {
        const point = { latlng: { lat: 45, lng: 9 } };
        expect(queryTimeSeries({ point })).toEqual({
            type: QUERY_TIME_SERIES,
            point
        });
        expect(queryTimeSeries()).toEqual({
            type: QUERY_TIME_SERIES,
            point: undefined
        });
    });

    it('timeSeriesLoaded creates TIME_SERIES_LOADED action', () => {
        const result = { rows: [], timeParam: '2024' };
        expect(timeSeriesLoaded(result)).toEqual({
            type: TIME_SERIES_LOADED,
            result
        });
    });

    it('timeSeriesError creates TIME_SERIES_ERROR action', () => {
        const error = { message: 'Failed' };
        expect(timeSeriesError(error)).toEqual({
            type: TIME_SERIES_ERROR,
            error
        });
    });

    it('setLoading creates LOADING action', () => {
        expect(setLoading(true)).toEqual({
            type: LOADING,
            loading: true
        });
        expect(setLoading(false)).toEqual({
            type: LOADING,
            loading: false
        });
    });

    it('clearTimeSeries creates CLEAR_TIME_SERIES action', () => {
        expect(clearTimeSeries()).toEqual({ type: CLEAR_TIME_SERIES });
    });
});
