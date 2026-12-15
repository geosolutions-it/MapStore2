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
import { NCWMS_MODES } from '../../constants';
import {
    buildGetTimeSeriesRequest,
    clearProbeCache,
    createCursorLine,
    formatCoord,
    isLayerTimeSeriesSupported,
    isNcWmsUnsupportedException,
    normalizeBaseWmsUrl,
    parseOGCServiceException,
    parseTimeSeriesCSV,
    probeNcWmsSupport,
    resolveTimeRange
} from '../TimeSeriesUtils';

describe('TimeSeriesUtils', () => {
    let mockAxios;

    beforeEach(() => {
        clearProbeCache();
        mockAxios = new MockAdapter(axios);
    });

    afterEach(() => {
        mockAxios.restore();
        clearProbeCache();
    });

    it('normalizes base WMS URLs by stripping query parameters', () => {
        expect(normalizeBaseWmsUrl('http://localhost:8008/geoserver/wms?SERVICE=WMS')).toBe('http://localhost:8008/geoserver/wms');
        expect(normalizeBaseWmsUrl(['http://example.com/wms?foo=1'])).toBe('http://example.com/wms');
        expect(normalizeBaseWmsUrl(null)).toBe('');
    });

    it('parses both WMS 1.1.1 ServiceExceptionReport and OWS ExceptionReport', () => {
        const wms111 = '<ServiceExceptionReport><ServiceException code="OperationNotSupported" locator="GetTimeSeries">No such operation WMS 1.1.1 GetTimeSeries</ServiceException></ServiceExceptionReport>';
        expect(parseOGCServiceException(wms111)).toEqual({
            code: 'OperationNotSupported',
            locator: 'GetTimeSeries',
            message: 'No such operation WMS 1.1.1 GetTimeSeries'
        });

        const ows = '<ows:ExceptionReport><ows:Exception exceptionCode="LayerNotDefined" locator="layers"><ows:ExceptionText>Could not find layer sample_layer</ows:ExceptionText></ows:Exception></ows:ExceptionReport>';
        expect(parseOGCServiceException(ows)).toEqual({
            code: 'LayerNotDefined',
            locator: 'layers',
            message: 'Could not find layer sample_layer'
        });

        expect(parseOGCServiceException('Time (UTC),GRAY_INDEX\n2024-01-01T00:00:00Z,5.0')).toBe(null);
    });

    it('distinguishes missing GetTimeSeries operation from ncWMS handler validation errors', () => {
        expect(isNcWmsUnsupportedException({
            code: 'OperationNotSupported',
            locator: 'GetTimeSeries',
            message: 'No such operation WMS 1.1.1 GetTimeSeries'
        })).toBe(true);

        expect(isNcWmsUnsupportedException({
            code: 'OperationNotSupported',
            locator: 'QUERY_LAYERS',
            message: 'Either no layer was queryable, or no layers were specified using QUERY_LAYERS'
        })).toBe(false);

        expect(isNcWmsUnsupportedException({
            code: 'LayerNotDefined',
            locator: 'layers',
            message: 'Could not find layer sample_layer'
        })).toBe(false);
    });

    it('probes ncWMS support, caches success/unsupported, and avoids caching transient errors', (done) => {
        const testLayer = { name: 'sample_layer' };
        mockAxios.onGet('http://geo.local/geoserver/wms').replyOnce(200,
            '<ServiceExceptionReport><ServiceException code="StyleNotDefined" locator="styles">Style not defined</ServiceException></ServiceExceptionReport>'
        );
        mockAxios.onGet('http://plain.local/geoserver/wms').replyOnce(200,
            '<ServiceExceptionReport><ServiceException code="OperationNotSupported" locator="GetTimeSeries">No such operation WMS 1.1.1 GetTimeSeries</ServiceException></ServiceExceptionReport>'
        );
        mockAxios.onGet('http://flaky.local/wms').replyOnce(503, 'Service Unavailable');

        Promise.all([
            probeNcWmsSupport('http://geo.local/geoserver/wms', { layer: testLayer }),
            probeNcWmsSupport('http://geo.local/geoserver/wms', { layer: testLayer }),
            probeNcWmsSupport('http://plain.local/geoserver/wms', { layer: testLayer }),
            probeNcWmsSupport('http://flaky.local/wms', { layer: testLayer })
        ]).then(([supported1, supported2, unsupported, flaky]) => {
            expect(supported1).toBe(true);
            expect(supported2).toBe(true);
            expect(unsupported).toBe(false);
            expect(flaky).toBe(null);
            // Only 3 HTTP calls due to caching on geo.local
            expect(mockAxios.history.get.length).toBe(3);
            expect({ ...mockAxios.history.get[0].params }).toEqual({
                service: 'WMS',
                version: '1.1.1',
                request: 'GetTimeSeries',
                layers: 'sample_layer',
                query_layers: 'sample_layer'
            });

            mockAxios.onGet('http://flaky.local/wms').replyOnce(200,
                '<ServiceExceptionReport><ServiceException code="StyleNotDefined" locator="styles">Missing</ServiceException></ServiceExceptionReport>'
            );
            return probeNcWmsSupport('http://flaky.local/wms', { layer: testLayer });
        }).then((recovered) => {
            expect(recovered).toBe(true);
            done();
        }).catch(done);
    });

    it('does not cache LayerNotDefined probe responses so subsequent probes retry', (done) => {
        mockAxios.onGet('http://restricted.local/wms').replyOnce(200,
            '<ServiceExceptionReport><ServiceException code="LayerNotDefined" locator="layers">Could not find layer sample_layer</ServiceException></ServiceExceptionReport>'
        );

        probeNcWmsSupport('http://restricted.local/wms', { layer: { name: 'sample_layer' } })
            .then((result) => {
                expect(result).toBe(null);
                mockAxios.onGet('http://restricted.local/wms').replyOnce(200,
                    '<ServiceExceptionReport><ServiceException code="StyleNotDefined" locator="styles">Missing</ServiceException></ServiceExceptionReport>'
                );
                return probeNcWmsSupport('http://restricted.local/wms', { layer: { name: 'other_layer' } });
            })
            .then((retried) => {
                expect(retried).toBe(true);
                expect(mockAxios.history.get.length).toBe(2);
                done();
            })
            .catch(done);
    });

    it('evaluates layer support across auto, enabled, and disabled modes', () => {
        const wmsLayer = {
            id: 'l1',
            type: 'wms',
            url: 'http://geo.local/geoserver/wms',
            dimensions: [{ name: 'time', values: ['2024-01-01T00:00:00Z', '2025-12-01T00:00:00Z'] }]
        };
        const probes = { 'http://geo.local/geoserver/wms': true };
        expect(isLayerTimeSeriesSupported(wmsLayer, probes)).toBe(true);
        expect(isLayerTimeSeriesSupported(wmsLayer, {})).toBe(false);
        expect(isLayerTimeSeriesSupported({ ...wmsLayer, ncwms: { mode: NCWMS_MODES.DISABLED } }, probes)).toBe(false);
        expect(isLayerTimeSeriesSupported({ type: 'wms', url: 'http://unknown/wms', ncwms: { mode: NCWMS_MODES.ENABLED } }, {})).toBe(true);
        expect(isLayerTimeSeriesSupported({ type: 'wfs', url: 'http://geo.local/wfs' }, probes)).toBe(false);
    });

    it('resolves time ranges from Timeline (single instant fallback vs range)', () => {
        const layerDomain = { min: '2024-01-01T00:00:00Z', max: '2025-12-01T00:00:00Z' };

        const singleInstant = resolveTimeRange({
            currentTime: '2024-06-01T00:00:00Z',
            layerDomain
        });
        expect(singleInstant).toEqual({
            timeParam: '2024-01-01T00:00:00Z/2025-12-01T00:00:00Z',
            start: '2024-01-01T00:00:00Z',
            end: '2025-12-01T00:00:00Z',
            cursorTime: '2024-06-01T00:00:00Z',
            isTimelineRange: false
        });

        const rangeMode = resolveTimeRange({
            currentTime: '2025-06-01T00:00:00Z',
            offsetTime: '2024-06-01T00:00:00Z',
            layerDomain
        });
        expect(rangeMode).toEqual({
            timeParam: '2024-06-01T00:00:00Z/2025-06-01T00:00:00Z',
            start: '2024-06-01T00:00:00Z',
            end: '2025-06-01T00:00:00Z',
            cursorTime: '2025-06-01T00:00:00Z',
            isTimelineRange: true
        });
    });

    it('builds WMS 1.1.1 GetTimeSeries request with raster style for GeoServer and centered pixel', () => {
        const layer = {
            id: 'ncwms_test:airtemp',
            name: 'ncwms_test:airtemp',
            title: 'airtemp',
            type: 'wms',
            url: 'http://localhost:8008/geoserver/wms?foo=bar',
            style: 'ncwms_test:temperature_rdylbu',
            params: { time: '2024-01-01T00:00:00Z', cql_filter: 'BBOX()' }
        };
        const { url, request } = buildGetTimeSeriesRequest(layer, {
            map: { projection: 'EPSG:3857', resolution: 1000 },
            point: { latlng: { lat: 43.5, lng: 11.2 } },
            time: '2024-01-01T00:00:00Z/2025-12-01T00:00:00Z'
        });

        expect(url).toBe('http://localhost:8008/geoserver/wms');
        expect(request.service).toBe('WMS');
        expect(request.version).toBe('1.1.1');
        expect(request.request).toBe('GetTimeSeries');
        expect(request.query_layers).toBe('ncwms_test:airtemp');
        expect(request.styles).toBe('raster');
        expect(request.info_format).toBe('text/csv');
        expect(request.time).toBe('2024-01-01T00:00:00Z/2025-12-01T00:00:00Z');
        expect(request.x).toBe(50);
        expect(request.y).toBe(50);
        expect(request.width).toBe(101);
        expect(request.height).toBe(101);
        expect(request.srs).toBe('EPSG:3857');
    });

    it('parses GetTimeSeries CSV preserving metadata comments, units, and nodata gaps', () => {
        const csv = [
            '# Geographic Bounding Box: 11.0,43.0,11.5,43.8',
            '# Latitude: 43.5',
            '# Longitude: 11.2',
            'Time (UTC),GRAY_INDEX (°C)',
            '2024-03-01T00:00:00.000Z,8.27',
            '2024-01-01T00:00:00.000Z,5.72',
            '2024-02-01T00:00:00.000Z,'
        ].join('\n');

        const parsed = parseTimeSeriesCSV(csv);
        expect(parsed.comments.Latitude).toBe('43.5');
        expect(parsed.comments.Longitude).toBe('11.2');
        expect(parsed.xLabel).toBe('Time (UTC)');
        expect(parsed.yLabel).toBe('GRAY_INDEX (°C)');
        expect(parsed.seriesName).toBe('GRAY_INDEX');
        expect(parsed.unit).toBe('°C');
        expect(parsed.rows).toEqual([
            { time: '2024-01-01T00:00:00.000Z', value: 5.72 },
            { time: '2024-02-01T00:00:00.000Z', value: null },
            { time: '2024-03-01T00:00:00.000Z', value: 8.27 }
        ]);
    });

    it('formats coordinate value to 5 decimals or returns fallback dash', () => {
        expect(formatCoord(43.123456)).toBe('43.12346');
        expect(formatCoord(0)).toBe('0.00000');
        expect(formatCoord(-11.987654)).toBe('-11.98765');
        expect(formatCoord(NaN)).toBe('-');
        expect(formatCoord(null)).toBe('-');
        expect(formatCoord(undefined)).toBe('-');
        expect(formatCoord('43.12')).toBe('-');
    });

    it('creates Plotly cursor line shape configuration', () => {
        expect(createCursorLine('2024-01-01T00:00:00Z')).toEqual({
            type: 'line',
            xref: 'x',
            yref: 'paper',
            x0: '2024-01-01T00:00:00Z',
            x1: '2024-01-01T00:00:00Z',
            y0: 0,
            y1: 1,
            line: {
                color: '#ff5722',
                width: 2,
                dash: 'dash'
            }
        });
    });
});
