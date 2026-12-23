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
import MockAdapter from 'axios-mock-adapter';

import axios from '../../../../libs/ajax';
import filterWidget from '../filterWidget';

const WFS_URL = '/geoserver/wfs';
const LAYER = { type: 'wms', name: 'test:events', url: '/geoserver/wms', search: { type: 'wfs', url: WFS_URL } };
const intervalFilter = (data = {}) => ({
    id: 'f1',
    data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', layer: LAYER, valueAttribute: 'val', valueAttributeType: 'number', ...data },
    layout: { variant: 'fields', selectionMode: 'range' }
});
const toFeatures = (attribute, value) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { [attribute]: value } }] });

describe('filterWidget enhancer, limits of a continuous interval', () => {
    let mockAxios;
    let received;
    const Sink = filterWidget(({ rangeBounds, loading, fetchError }) => {
        received = { rangeBounds, loading, fetchError };
        return <div />;
    });
    // The enhancer fetches after mount: the check is repeated until it passes or the time is over.
    const waitFor = (check, done, attempts = 40) => {
        try {
            check();
            done();
        } catch (e) {
            if (attempts === 0) {
                done(e);
                return;
            }
            setTimeout(() => waitFor(check, done, attempts - 1), 25);
        }
    };
    // Replies to the feature requests with the smallest or the largest value, by the sort order asked.
    const mockLayerValues = ({ attribute = 'val', lowest, highest }) => {
        mockAxios.onPost().reply((config) => [200, toFeatures(attribute, config.data.indexOf('DESC') >= 0 ? highest : lowest)]);
        mockAxios.onGet().reply(200, {});
    };
    const render = (filterData) => ReactDOM.render(<Sink filterData={filterData} />, document.getElementById('container'));
    const getFeatureRequests = () => mockAxios.history.post.map(request => request.data);

    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        mockAxios = new MockAdapter(axios);
        received = undefined;
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        mockAxios.restore();
        setTimeout(done);
    });

    it('reads the smallest and the largest value of the layer with two requests of one feature', (done) => {
        mockLayerValues({ lowest: 3.5, highest: 884.3 });
        render(intervalFilter());
        waitFor(() => {
            expect(received.rangeBounds).toEqual({ min: 3.5, max: 884.3 });
            const requests = getFeatureRequests();
            expect(requests.length).toBe(2);
            expect(requests.filter(body => body.indexOf('DESC') >= 0).length).toBe(1);
            expect(requests.every(body => body.indexOf('maxFeatures="1"') >= 0)).toBe(true);
            expect(requests.every(body => body.indexOf('val') >= 0)).toBe(true);
        }, done);
    });

    it('uses the limits of the author without asking the layer', (done) => {
        mockLayerValues({ lowest: 3.5, highest: 884.3 });
        render(intervalFilter({ range: { bounds: 'manual', min: 100, max: 500 } }));
        waitFor(() => {
            expect(received.rangeBounds).toEqual({ min: 100, max: 500 });
            expect(getFeatureRequests().length).toBe(0);
        }, done);
    });

    it('asks the layer only for the side the author left empty', (done) => {
        mockLayerValues({ lowest: 3.5, highest: 884.3 });
        render(intervalFilter({ range: { bounds: 'manual', min: 100 } }));
        waitFor(() => {
            expect(received.rangeBounds).toEqual({ min: 100, max: 884.3 });
            const requests = getFeatureRequests();
            expect(requests.length).toBe(1);
            expect(requests[0].indexOf('DESC') >= 0).toBe(true);
        }, done);
    });

    it('reads the dates in the form of their type', (done) => {
        mockLayerValues({ attribute: 'd', lowest: '2024-01-01Z', highest: '2024-03-04Z' });
        render(intervalFilter({ valueAttribute: 'd', valueAttributeType: 'date' }));
        waitFor(() => {
            expect(received.rangeBounds).toEqual({ min: '2024-01-01T00:00:00.000Z', max: '2024-03-04T00:00:00.000Z' });
        }, done);
    });

    it('gives no bounds when the layer answers a minimum after the maximum', (done) => {
        mockLayerValues({ attribute: 'd', lowest: '4713-01-01T00:00:00Z', highest: '2000-06-08T00:00:00Z' });
        render(intervalFilter({ valueAttribute: 'd', valueAttributeType: 'date-time' }));
        waitFor(() => {
            expect(getFeatureRequests().length).toBe(2);
            expect(received.rangeBounds).toEqual({ min: null, max: null });
        }, done);
    });

    it('asks nothing and gives no bounds without a value attribute', (done) => {
        mockLayerValues({ lowest: 3.5, highest: 884.3 });
        render(intervalFilter({ valueAttribute: undefined }));
        waitFor(() => {
            expect(received.loading).toBe(false);
            expect(received.rangeBounds).toBe(null);
            expect(getFeatureRequests().length).toBe(0);
        }, done);
    });

    it('reports the error and gives no bounds when the request fails', (done) => {
        mockAxios.onPost().reply(500);
        mockAxios.onGet().reply(200, {});
        render(intervalFilter());
        waitFor(() => {
            expect(received.fetchError).toBe(true);
            expect(received.rangeBounds).toBe(null);
        }, done);
    });
});
