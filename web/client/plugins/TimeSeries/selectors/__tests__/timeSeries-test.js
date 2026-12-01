/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import {
    isTimeSeriesEnabledSelector,
    isLoadingSelector,
    selectedLayerIdSelector,
    pointSelector,
    probesSelector,
    resultSelector,
    errorSelector,
    isListeningClickSelector,
    supportedTimeSeriesLayersSelector,
    selectedTimeSeriesLayerSelector,
    selectedLayerTimeDomainSelector,
    resolvedTimeRangeSelector
} from '../timeSeries';
import { CONTROL_NAME } from '../../constants';

describe('TimeSeries selectors', () => {
    it('isTimeSeriesEnabledSelector checks control state', () => {
        expect(isTimeSeriesEnabledSelector({
            controls: { [CONTROL_NAME]: { enabled: true } }
        })).toBe(true);
        expect(isTimeSeriesEnabledSelector({
            controls: { [CONTROL_NAME]: { enabled: false } }
        })).toBe(false);
        expect(isTimeSeriesEnabledSelector({})).toBe(false);
    });

    it('simple state selectors return state values or defaults', () => {
        const state = {
            timeSeries: {
                loading: true,
                selectedLayerId: 'layer-1',
                point: { latlng: { lat: 10, lng: 20 } },
                probes: { 'http://geo/wms': true },
                result: { rows: [] },
                error: { message: 'err' }
            }
        };

        expect(isLoadingSelector(state)).toBe(true);
        expect(selectedLayerIdSelector(state)).toBe('layer-1');
        expect(pointSelector(state)).toEqual({ latlng: { lat: 10, lng: 20 } });
        expect(probesSelector(state)).toEqual({ 'http://geo/wms': true });
        expect(resultSelector(state)).toEqual({ rows: [] });
        expect(errorSelector(state)).toEqual({ message: 'err' });

        expect(isLoadingSelector({})).toBe(false);
        expect(selectedLayerIdSelector({})).toBe(null);
        expect(pointSelector({})).toBe(null);
        expect(probesSelector({})).toEqual({});
        expect(resultSelector({})).toBe(null);
        expect(errorSelector({})).toBe(null);
    });

    it('isListeningClickSelector checks map click listeners', () => {
        expect(isListeningClickSelector({
            map: { present: { eventListeners: { click: [CONTROL_NAME] } } }
        })).toBe(true);
        expect(isListeningClickSelector({
            map: { present: { eventListeners: { click: ['other'] } } }
        })).toBe(false);
        expect(isListeningClickSelector({})).toBe(false);
    });

    it('supportedTimeSeriesLayersSelector filters only active/visible and supported time layers', () => {
        const layers = [
            {
                id: 'l1',
                type: 'wms',
                url: 'http://geo/wms',
                visibility: true,
                dimensions: [{ name: 'time', values: ['2024-01-01'] }]
            },
            {
                id: 'l2',
                type: 'wms',
                url: 'http://geo/wms',
                visibility: false,
                dimensions: [{ name: 'time', values: ['2024-01-01'] }]
            },
            {
                id: 'l3',
                type: 'wms',
                url: 'http://other/wms',
                visibility: true,
                dimensions: [{ name: 'time', values: ['2024-01-01'] }]
            },
            {
                id: 'l4',
                type: 'wms',
                url: 'http://geo/wms',
                visibility: true,
                ncwms: { mode: 'disabled' },
                dimensions: [{ name: 'time', values: ['2024-01-01'] }]
            }
        ];
        const state = {
            layers: { flat: layers },
            timeSeries: {
                probes: {
                    'http://geo/wms': true,
                    'http://other/wms': false
                }
            }
        };

        const supported = supportedTimeSeriesLayersSelector(state);
        expect(supported.length).toBe(1);
        expect(supported[0].id).toBe('l1');
    });

    it('selectedTimeSeriesLayerSelector resolves selected layer or fallback', () => {
        const layers = [
            { id: 'l1', type: 'wms', url: 'http://geo/wms', visibility: true, dimensions: [{ name: 'time', values: ['2024'] }] },
            { id: 'l2', type: 'wms', url: 'http://geo/wms', visibility: true, dimensions: [{ name: 'time', values: ['2024'] }] }
        ];
        const stateWithSelected = {
            layers: { flat: layers },
            timeSeries: {
                selectedLayerId: 'l2',
                probes: { 'http://geo/wms': true }
            }
        };
        expect(selectedTimeSeriesLayerSelector(stateWithSelected).id).toBe('l2');

        const stateWithoutSelected = {
            layers: { flat: layers },
            timeSeries: {
                selectedLayerId: null,
                probes: { 'http://geo/wms': true }
            }
        };
        expect(selectedTimeSeriesLayerSelector(stateWithoutSelected).id).toBe('l1');

        expect(selectedTimeSeriesLayerSelector({})).toBe(null);
    });

    it('selectedLayerTimeDomainSelector extracts dimension descriptor', () => {
        const state = {
            layers: {
                flat: [{
                    id: 'l1',
                    type: 'wms',
                    url: 'http://geo/wms',
                    visibility: true,
                    dimensions: [{ name: 'time', domain: '2020-01-01--2025-01-01' }]
                }]
            },
            timeSeries: {
                probes: { 'http://geo/wms': true }
            }
        };
        const domain = selectedLayerTimeDomainSelector(state);
        expect(domain).toExist();
        expect(domain.min).toBe('2020-01-01');
        expect(domain.max).toBe('2025-01-01');

        expect(selectedLayerTimeDomainSelector({})).toBe(null);
    });

    it('resolvedTimeRangeSelector delegates to resolveTimeRange for single and range modes', () => {
        const baseState = {
            layers: {
                flat: [{
                    id: 'l1',
                    type: 'wms',
                    url: 'http://geo/wms',
                    visibility: true,
                    dimensions: [{ name: 'time', domain: '2020-01-01--2025-01-01' }]
                }]
            },
            timeSeries: {
                probes: { 'http://geo/wms': true }
            }
        };

        const singleState = {
            ...baseState,
            dimension: {
                currentTime: '2024-06-15T00:00:00Z',
                offsetTime: null
            }
        };
        const singleRange = resolvedTimeRangeSelector(singleState);
        expect(singleRange.isTimelineRange).toBe(false);
        expect(singleRange.cursorTime).toBe('2024-06-15T00:00:00Z');
        expect(singleRange.timeParam).toBe('2020-01-01/2025-01-01');

        const rangeState = {
            ...baseState,
            dimension: {
                currentTime: '2024-06-30T00:00:00Z',
                offsetTime: '2024-06-01T00:00:00Z'
            }
        };
        const rangeRange = resolvedTimeRangeSelector(rangeState);
        expect(rangeRange.isTimelineRange).toBe(true);
        expect(rangeRange.timeParam).toBe('2024-06-01T00:00:00Z/2024-06-30T00:00:00Z');
    });
});
