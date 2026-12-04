/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import * as Cesium from 'cesium';
import AxiosMockAdapter from 'axios-mock-adapter';

import axios from '../../../../../libs/ajax';
import Layers from '../../../../../utils/cesium/Layers';
import { getConfigProp, setConfigProp, removeConfigProp } from '../../../../../utils/ConfigUtils';
import { GOOGLE_MAP_TILES_URL } from '../../../../../utils/GoogleMapTilesUtils';
import '../GoogleTileLayer';

const SESSION_RESPONSE = {
    session: 'SESSION_TOKEN',
    expiry: '1900000000',
    tileWidth: 256,
    tileHeight: 256,
    imageFormat: 'jpeg'
};

describe('Cesium googletile layer', () => {
    let previousApiKeys;
    let mockAxios;
    let originalFetch;
    let viewportRequests;
    beforeEach(() => {
        previousApiKeys = getConfigProp('apiKeys');
        setConfigProp('apiKeys', { googleMapTilesAPIKey: 'TILES_KEY' });
        mockAxios = new AxiosMockAdapter(axios);
        // the provider requests the copyright of each level with Resource.fetch: no real requests in tests
        originalFetch = Cesium.Resource.fetch;
        viewportRequests = 0;
        Cesium.Resource.fetch = () => {
            viewportRequests++;
            return Promise.resolve(JSON.stringify({ copyright: 'Map data ©2026 Google' }));
        };
    });
    afterEach(() => {
        mockAxios.restore();
        Cesium.Resource.fetch = originalFetch;
        if (previousApiKeys === undefined) {
            removeConfigProp('apiKeys');
        } else {
            setConfigProp('apiKeys', previousApiKeys);
        }
    });

    it('returns null without API key', () => {
        removeConfigProp('apiKeys');
        expect(Layers.createLayer('googletile', { name: 'ROADMAP' })).toBe(null);
        expect(mockAxios.history.post.length).toBe(0);
    });

    it('creates the provider with the session of the preset', (done) => {
        mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
        Layers.createLayer('googletile', { name: 'HYBRID', language: 'it-IT', region: 'IT' })
            .then((provider) => {
                expect(provider instanceof Cesium.Google2DImageryProvider).toBe(true);
                expect(provider.tileWidth).toBe(256);
                expect(provider.tileHeight).toBe(256);
                expect(provider.credit.html).toContain('alt="Google"');
                const request = mockAxios.history.post[0];
                expect(request.params.key).toBe('TILES_KEY');
                expect(JSON.parse(request.data)).toEqual({ mapType: 'satellite', layerTypes: ['layerRoadmap'], language: 'it-IT', region: 'IT' });
                expect(viewportRequests > 0).toBe(true);
                done();
            })
            .catch(done);
    });

    it('rejects when the session request fails', (done) => {
        mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(403, { error: { message: 'API not enabled' } });
        Layers.createLayer('googletile', { name: 'ROADMAP' })
            .then(() => done(new Error('should reject')))
            .catch((e) => {
                expect(e.message).toBe('API not enabled');
                done();
            })
            .catch(done);
    });

    it('creates a new provider only when the session options change', () => {
        mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
        const options = { name: 'ROADMAP', visibility: true };
        expect(Layers.updateLayer('googletile', {}, { ...options, opacity: 0.5 }, options)).toBe(null);
        const newLayer = Layers.updateLayer('googletile', {}, { ...options, name: 'SATELLITE' }, options);
        expect(typeof newLayer.then).toBe('function');
        return newLayer;
    });
});
