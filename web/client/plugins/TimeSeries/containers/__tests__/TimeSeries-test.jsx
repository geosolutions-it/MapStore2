/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import TimeSeriesContainer from '../TimeSeries';

describe('TimeSeries container', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('renders null when enabled is false', () => {
        ReactDOM.render(<TimeSeriesContainer enabled={false} />, document.getElementById('container'));
        expect(document.getElementById('container').innerHTML).toBe('');
    });

    it('renders no supported layers alert when layers list is empty', () => {
        ReactDOM.render(
            <TimeSeriesContainer enabled layers={[]} />,
            document.getElementById('container')
        );
        const alert = document.querySelector('.time-series-alert');
        expect(alert).toExist();
        expect(alert.textContent).toContain('timeSeries.noSupportedLayers');
    });

    it('renders layer badge for single layer and click hint when no point picked', () => {
        const layer = { id: 'l1', name: 'layer1', title: 'Layer 1' };
        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={[layer]}
                selectedLayer={layer}
                point={null}
                loading={false}
            />,
            document.getElementById('container')
        );
        expect(document.querySelector('.time-series-layer-badge').textContent).toBe('Layer 1');
        expect(document.querySelector('.glyphicon-map-marker')).toExist();
    });

    it('renders layer select dropdown when multiple layers are present', () => {
        const layers = [
            { id: 'l1', name: 'layer1', title: 'Layer 1' },
            { id: 'l2', name: 'layer2', title: 'Layer 2' }
        ];
        const onSelectLayer = expect.createSpy();
        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={layers}
                selectedLayer={layers[0]}
                onSelectLayer={onSelectLayer}
            />,
            document.getElementById('container')
        );
        expect(document.querySelector('.Select')).toExist();
    });

    it('renders loading view when loading is true', () => {
        const layer = { id: 'l1', title: 'Layer 1' };
        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={[layer]}
                selectedLayer={layer}
                loading
            />,
            document.getElementById('container')
        );
        expect(document.querySelector('.loader-container')).toExist();
    });

    it('renders error alert when error prop is present', () => {
        const layer = { id: 'l1', title: 'Layer 1' };
        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={[layer]}
                selectedLayer={layer}
                error={{ message: 'Custom error message' }}
            />,
            document.getElementById('container')
        );
        const alert = document.querySelector('.alert-danger');
        expect(alert).toExist();
        expect(alert.textContent).toContain('Custom error message');
    });

    it('displays selected single date in TIME parameter row when in single mode', () => {
        const layer = { id: 'l1', title: 'Layer 1' };
        const result = {
            point: { latlng: { lat: 45.12345, lng: 9.12345 } },
            rows: [
                { time: '2024-01-01T00:00:00Z', value: 10 },
                { time: '2024-02-01T00:00:00Z', value: null }
            ],
            timeParam: '2020-01-01T00:00:00Z/2025-01-01T00:00:00Z'
        };
        const resolvedTimeRange = {
            isTimelineRange: false,
            cursorTime: '2024-01-15T00:00:00Z',
            timeParam: '2020-01-01T00:00:00Z/2025-01-01T00:00:00Z'
        };

        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={[layer]}
                selectedLayer={layer}
                result={result}
                resolvedTimeRange={resolvedTimeRange}
            />,
            document.getElementById('container')
        );

        const table = document.querySelector('.time-series-meta table');
        expect(table).toExist();
        expect(table.textContent).toContain('45.12345, 9.12345');
        expect(table.textContent).toContain('1 (+1 nodata)');
        expect(table.textContent).toContain('2024-01-15T00:00:00Z');
    });

    it('displays selected range in TIME parameter row when in range mode', () => {
        const layer = { id: 'l1', title: 'Layer 1' };
        const result = {
            point: { latlng: { lat: 45, lng: 9 } },
            rows: [{ time: '2024-06-01T00:00:00Z', value: 5 }],
            timeParam: '2020-01-01T00:00:00Z/2025-01-01T00:00:00Z'
        };
        const resolvedTimeRange = {
            isTimelineRange: true,
            timeParam: '2024-06-01T00:00:00Z/2024-06-30T00:00:00Z',
            start: '2024-06-01T00:00:00Z',
            end: '2024-06-30T00:00:00Z'
        };

        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={[layer]}
                selectedLayer={layer}
                result={result}
                resolvedTimeRange={resolvedTimeRange}
            />,
            document.getElementById('container')
        );

        const table = document.querySelector('.time-series-meta table');
        expect(table.textContent).toContain('timeSeries.meta.startTime');
        expect(table.textContent).toContain('2024-06-01T00:00:00Z');
        expect(table.textContent).toContain('timeSeries.meta.endTime');
        expect(table.textContent).toContain('2024-06-30T00:00:00Z');
        expect(table.textContent).toNotContain('timeSeries.meta.timeParam');
    });

    it('falls back to result.timeParam when resolvedTimeRange is absent', () => {
        const layer = { id: 'l1', title: 'Layer 1' };
        const result = {
            point: { latlng: { lat: 45, lng: 9 } },
            rows: [{ time: '2024-06-01T00:00:00Z', value: 5 }],
            timeParam: '2020-01-01/2025-01-01'
        };

        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={[layer]}
                selectedLayer={layer}
                result={result}
            />,
            document.getElementById('container')
        );

        const table = document.querySelector('.time-series-meta table');
        expect(table.textContent).toContain('2020-01-01/2025-01-01');
    });

    it('renders download button and triggers onCloseDock on close', () => {
        let closed = false;
        const layer = { id: 'l1', title: 'Layer 1' };
        const result = {
            point: { latlng: { lat: 45, lng: 9 } },
            rows: [{ time: '2024-01-01T00:00:00Z', value: 1 }],
            timeParam: '2024-01-01T00:00:00Z'
        };

        ReactDOM.render(
            <TimeSeriesContainer
                enabled
                layers={[layer]}
                selectedLayer={layer}
                result={result}
                onCloseDock={() => { closed = true; }}
            />,
            document.getElementById('container')
        );

        const downloadBtn = document.querySelector('.time-series-download button');
        expect(downloadBtn).toExist();

        const closeBtn = document.querySelector('.ms-close');
        expect(closeBtn).toExist();
        closeBtn.click();
        expect(closed).toBe(true);
    });
});
