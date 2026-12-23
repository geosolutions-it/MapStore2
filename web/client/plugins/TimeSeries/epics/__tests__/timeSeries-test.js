/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import MockAdapter from 'axios-mock-adapter';
import axios from '../../../../libs/ajax';
import { TEST_TIMEOUT, addTimeoutEpic, testEpic } from '../../../../epics/__tests__/epicTestUtils';
import * as allTimeSeriesEpics from '../timeSeries';
import {
    timeSeriesClickOnMapEpic,
    timeSeriesFetchTimeSeriesEpic,
    timeSeriesProbeNcWmsEpic,
    timeSeriesSyncPointPickEpic,
    timeSeriesTimelineSyncEpic,
    timeSeriesToggleControlEpic
} from '../timeSeries';
import {
    CLEAR_TIME_SERIES,
    LOADING,
    NCWMS_PROBED,
    QUERY_TIME_SERIES,
    SET_POINT,
    TIME_SERIES_LOADED,
    queryTimeSeries,
    setup
} from '../../actions/timeSeries';
import { SET_CONTROL_PROPERTY, toggleControl } from '../../../../actions/controls';
import { SET_CURRENT_TIME, SET_OFFSET_TIME } from '../../../../actions/dimension';
import { UPDATE_NODE } from '../../../../actions/layers';
import { CLICK_ON_MAP, REGISTER_EVENT_LISTENER, UNREGISTER_EVENT_LISTENER } from '../../../../actions/map';
import { CHANGE_MAPINFO_STATE } from '../../../../actions/mapInfo';
import { UPDATE_ADDITIONAL_LAYER, REMOVE_ADDITIONAL_LAYER } from '../../../../actions/additionallayers';
import { UPDATE_DOCK_PANELS } from '../../../../actions/maplayout';
import { CONTROL_NAME } from '../../constants';
import { clearProbeCache } from '../../utils/TimeSeriesUtils';

describe('timeSeries epics', () => {
    let mockAxios;

    const baseLayer = {
        id: 'airtemp',
        name: 'ncwms_test:airtemp',
        title: 'Air Temperature',
        type: 'wms',
        url: 'http://localhost:8008/geoserver/wms',
        visibility: true,
        dimensions: [{
            name: 'time',
            domain: '2024-01-01T00:00:00Z--2025-12-01T00:00:00Z'
        }]
    };

    beforeEach(() => {
        clearProbeCache();
        mockAxios = new MockAdapter(axios);
    });

    afterEach(() => {
        mockAxios.restore();
        clearProbeCache();
    });

    it('exports only epic functions cleanly for import * as epics', () => {
        const values = Object.values(allTimeSeriesEpics);
        expect(values.length).toBeGreaterThan(0);
        values.forEach((epicFn) => {
            expect(typeof epicFn).toBe('function');
        });
    });

    it('timeSeriesProbeNcWmsEpic probes time-enabled WMS endpoints once and caches result', (done) => {
        mockAxios.onGet('http://localhost:8008/geoserver/wms').replyOnce(200,
            '<ServiceExceptionReport><ServiceException code="StyleNotDefined" locator="styles">Style not defined</ServiceException></ServiceExceptionReport>'
        );

        const state = {
            layers: { flat: [baseLayer] },
            timeSeries: { probes: {} }
        };

        testEpic(timeSeriesProbeNcWmsEpic, 1, setup(), (actions) => {
            expect(actions.length).toBe(1);
            expect(actions[0].type).toBe(NCWMS_PROBED);
            expect(actions[0].url).toBe('http://localhost:8008/geoserver/wms');
            expect(actions[0].supported).toBe(true);
            done();
        }, state);
    });

    it('timeSeriesToggleControlEpic registers click listener and temporarily disables/restores Identify', (done) => {
        const enabledState = {
            controls: { [CONTROL_NAME]: { enabled: true } },
            mapInfo: { enabled: true },
            layers: { flat: [baseLayer] },
            timeSeries: { probes: { 'http://localhost:8008/geoserver/wms': true } }
        };

        testEpic(timeSeriesToggleControlEpic, 5, toggleControl(CONTROL_NAME), (actions) => {
            expect(actions[0].type).toBe(UPDATE_DOCK_PANELS);
            expect(actions[0].action).toBe('add');
            expect(actions[1].type).toBe(REGISTER_EVENT_LISTENER);
            expect(actions[4]).toEqual({ type: CHANGE_MAPINFO_STATE, enabled: false });

            const disabledState = {
                controls: { [CONTROL_NAME]: { enabled: false } },
                mapInfo: { enabled: false }
            };
            testEpic(timeSeriesToggleControlEpic, 5, { type: SET_CONTROL_PROPERTY, control: CONTROL_NAME, property: 'enabled', value: false }, (closeActions) => {
                expect(closeActions[0].type).toBe(UNREGISTER_EVENT_LISTENER);
                expect(closeActions[1].type).toBe(REMOVE_ADDITIONAL_LAYER);
                expect(closeActions[2].type).toBe(CLEAR_TIME_SERIES);
                expect(closeActions[3]).toEqual({ type: CHANGE_MAPINFO_STATE, enabled: true });
                expect(closeActions[4].type).toBe(UPDATE_DOCK_PANELS);
                expect(closeActions[4].action).toBe('remove');
                done();
            }, disabledState, done);
        }, enabledState, done);
    });

    it('timeSeriesClickOnMapEpic emits setPoint, vector marker overlay, and queryTimeSeries when active', (done) => {
        const state = {
            controls: { [CONTROL_NAME]: { enabled: true } },
            map: { present: { eventListeners: { click: [CONTROL_NAME] } } }
        };
        const point = { latlng: { lat: 43.5, lng: 11.2 } };

        testEpic(timeSeriesClickOnMapEpic, 3, { type: CLICK_ON_MAP, point }, (actions) => {
            expect(actions[0].type).toBe(SET_POINT);
            expect(actions[1].type).toBe(UPDATE_ADDITIONAL_LAYER);
            expect(actions[2].type).toBe(QUERY_TIME_SERIES);
            expect(actions[2].point).toEqual(point);
            done();
        }, state);
    });

    it('timeSeriesFetchTimeSeriesEpic fetches GetTimeSeries CSV and falls back from raster style on StyleNotDefined', (done) => {
        mockAxios.onGet('http://localhost:8008/geoserver/wms').replyOnce(200,
            '<ServiceExceptionReport><ServiceException code="StyleNotDefined">Style raster not found</ServiceException></ServiceExceptionReport>'
        );
        mockAxios.onGet('http://localhost:8008/geoserver/wms').replyOnce(200,
            '# Latitude: 43.5\n# Longitude: 11.2\nTime (UTC),GRAY_INDEX (°C)\n2024-01-01T00:00:00.000Z,5.72\n'
        );

        const state = {
            layers: { flat: [baseLayer] },
            map: { present: { projection: 'EPSG:4326', resolution: 0.01 } },
            timeSeries: {
                probes: { 'http://localhost:8008/geoserver/wms': true },
                selectedLayerId: 'airtemp'
            }
        };
        const point = { latlng: { lat: 43.5, lng: 11.2 } };

        testEpic(timeSeriesFetchTimeSeriesEpic, 2, queryTimeSeries({ point }), (actions) => {
            expect(actions[0].type).toBe(LOADING);
            expect(actions[0].loading).toBe(true);
            expect(actions[1].type).toBe(TIME_SERIES_LOADED);
            expect(actions[1].result.unit).toBe('°C');
            expect(actions[1].result.stylesUsed).toBe('');
            expect(actions[1].result.rows).toEqual([
                { time: '2024-01-01T00:00:00.000Z', value: 5.72 }
            ]);
            expect(mockAxios.history.get[0].params.styles).toBe('raster');
            expect(mockAxios.history.get[1].params.styles).toBe('');
            done();
        }, state);
    });

    it('timeSeriesTimelineSyncEpic re-queries on range offsetTime changes and skips single-instant cursor moves', (done) => {
        const fullTimeParam = '2024-01-01T00:00:00Z/2025-12-01T00:00:00Z';
        const stateSingle = {
            controls: { [CONTROL_NAME]: { enabled: true } },
            layers: { flat: [baseLayer] },
            dimension: { currentTime: '2024-06-01T00:00:00Z' },
            timeSeries: {
                probes: { 'http://localhost:8008/geoserver/wms': true },
                selectedLayerId: 'airtemp',
                point: { latlng: { lat: 43.5, lng: 11.2 } },
                result: { timeParam: fullTimeParam }
            }
        };

        testEpic(addTimeoutEpic(timeSeriesTimelineSyncEpic, 400), 1, { type: SET_CURRENT_TIME, time: '2024-06-01T00:00:00Z' }, (singleActions) => {
            expect(singleActions.length).toBe(1);
            expect(singleActions[0].type).toBe(TEST_TIMEOUT);

            const stateRange = {
                ...stateSingle,
                dimension: {
                    currentTime: '2024-06-01T00:00:00Z',
                    offsetTime: '2024-09-01T00:00:00Z'
                }
            };
            testEpic(timeSeriesTimelineSyncEpic, 1, { type: SET_OFFSET_TIME, offsetTime: '2024-09-01T00:00:00Z' }, (rangeActions) => {
                expect(rangeActions.length).toBe(1);
                expect(rangeActions[0].type).toBe(QUERY_TIME_SERIES);
                done();
            }, stateRange);
        }, stateSingle);
    });

    it('timeSeriesSyncPointPickEpic clears time series when no supported layer remains visible', (done) => {
        const state = {
            controls: { [CONTROL_NAME]: { enabled: true } },
            mapInfo: { enabled: false },
            map: { present: { eventListeners: { click: [CONTROL_NAME] } } },
            layers: { flat: [{ ...baseLayer, visibility: false }] },
            timeSeries: {
                probes: { 'http://localhost:8008/geoserver/wms': true },
                point: { latlng: { lat: 43.5, lng: 11.2 } }
            }
        };

        testEpic(timeSeriesSyncPointPickEpic, 1, { type: UPDATE_NODE, node: 'airtemp', properties: { visibility: false } }, (actions) => {
            expect(actions.length).toBe(1);
            expect(actions[0].type).toBe(CLEAR_TIME_SERIES);
            done();
        }, state);
    });
});
