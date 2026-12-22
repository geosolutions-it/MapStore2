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
import * as Cesium from 'cesium';
import AxiosMockAdapter from 'axios-mock-adapter';
import { waitFor } from '@testing-library/react';

import axios from '../../../../../libs/ajax';
import CesiumLayer from '../../Layer';
import Layers from '../../../../../utils/cesium/Layers';
import { getConfigProp, setConfigProp, removeConfigProp } from '../../../../../utils/ConfigUtils';
import { GOOGLE_MAP_TILES_URL } from '../../../../../utils/GoogleMapTilesUtils';
import '../GoogleTileLayer';
import { GOOGLE_TILE_LAYER_TYPE } from '../../../../../api/GoogleMapTiles';

const SESSION_RESPONSE = {
    session: 'SESSION_TOKEN',
    expiry: '1900000000',
    tileWidth: 256,
    tileHeight: 256,
    imageFormat: 'jpeg'
};

const GOOGLE_RULE_PATTERN = '^https://tile\\.googleapis\\.com/';

describe('Cesium googletile layer', () => {
    let previousApiKeys;
    let previousRules;
    let mockAxios;
    let originalFetch;
    let viewportRequests;
    beforeEach(() => {
        previousApiKeys = getConfigProp('apiKeys');
        previousRules = getConfigProp('requestsConfigurationRules');
        removeConfigProp('requestsConfigurationRules');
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
        expect.restoreSpies();
        mockAxios.restore();
        Cesium.Resource.fetch = originalFetch;
        [['apiKeys', previousApiKeys], ['requestsConfigurationRules', previousRules]].forEach(([name, value]) => {
            if (value === undefined) {
                removeConfigProp(name);
            } else {
                setConfigProp(name, value);
            }
        });
    });

    it('returns undefined without API key (waiting for the rules, not a creation error)', () => {
        removeConfigProp('apiKeys');
        const warn = expect.spyOn(console, 'warn');
        expect(Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'ROADMAP', visibility: true })).toBe(undefined);
        expect.restoreSpies();
        expect(warn.calls.length).toBe(1);
        expect(mockAxios.history.post.length).toBe(0);
    });

    it('creates the provider with the key of the rule when the rules change', () => {
        removeConfigProp('apiKeys');
        const warn = expect.spyOn(console, 'warn');
        mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
        const options = { name: 'ROADMAP', visibility: true };
        // without key and without rules changes: nothing to create
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, undefined, { ...options, name: 'SATELLITE' }, options)).toBe(null);
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, undefined, { ...options, requestRuleRefreshHash: 'hash-1' }, options)).toBe(null);
        expect.restoreSpies();
        expect(warn.calls.length).toBe(1);
        setConfigProp('requestsConfigurationRules', [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }]);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, undefined, { ...options, requestRuleRefreshHash: 'hash-2' }, { ...options, requestRuleRefreshHash: 'hash-1' });
        expect(typeof newLayer.then).toBe('function');
        return newLayer.then((provider) => {
            expect(provider instanceof Cesium.Google2DImageryProvider).toBe(true);
            expect(mockAxios.history.post[0].params.key).toBe('RULE_KEY');
        });
    });

    it('creates the provider with the session of the preset', (done) => {
        mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
        Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'HYBRID', language: 'it-IT', region: 'IT', visibility: true })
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
        Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'ROADMAP', visibility: true })
            .then(() => done(new Error('should reject')))
            .catch((e) => {
                expect(e.message).toBe('API not enabled');
                done();
            })
            .catch(done);
    });

    it('does not create the provider for hidden layers', () => {
        const warn = expect.spyOn(console, 'warn');
        expect(Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'ROADMAP', visibility: false })).toBe(undefined);
        expect(Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'ROADMAP' })).toBe(undefined);
        expect.restoreSpies();
        expect(warn.calls.length).toBe(0);
        expect(mockAxios.history.post.length).toBe(0);
    });

    it('replaces the provider with an empty one when the API key is no longer available', () => {
        removeConfigProp('apiKeys');
        const warn = expect.spyOn(console, 'warn');
        const created = { name: 'ROADMAP', visibility: true, requestRuleRefreshHash: 'hash-1' };
        const removed = { ...created, requestRuleRefreshHash: 'hash-2' };
        // the rule with the key has been removed
        const emptyProvider = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, { googleOptions: created }, removed, created);
        expect(emptyProvider instanceof Cesium.UrlTemplateImageryProvider).toBe(true);
        expect(emptyProvider.googleMissingKey).toBe(true);
        expect(emptyProvider.url).toContain('data:image/png');
        // still without key: the empty provider is kept
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, emptyProvider, { ...removed, name: 'SATELLITE' }, removed)).toBe(null);
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, emptyProvider, { ...removed, name: 'SATELLITE', opacity: 0.5 }, { ...removed, name: 'SATELLITE' })).toBe(null);
        expect(warn.calls.length).toBe(2);
        expect.restoreSpies();
        expect(mockAxios.history.post.length).toBe(0);
        // the key is available again
        mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
        setConfigProp('requestsConfigurationRules', [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }]);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, emptyProvider, { ...removed, requestRuleRefreshHash: 'hash-3' }, removed);
        expect(typeof newLayer.then).toBe('function');
        return newLayer.then((provider) => {
            expect(provider instanceof Cesium.Google2DImageryProvider).toBe(true);
            expect(mockAxios.history.post[0].params.key).toBe('RULE_KEY');
        });
    });

    it('creates a new provider only when the session options change', () => {
        mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
        const options = { name: 'ROADMAP', visibility: true };
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, {}, { ...options, opacity: 0.5 }, options)).toBe(null);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, {}, { ...options, name: 'SATELLITE' }, options);
        expect(typeof newLayer.then).toBe('function');
        return newLayer;
    });

    describe('with the cesium Layer component', () => {
        let map;
        beforeEach((done) => {
            document.body.innerHTML = '<div id="map"></div><div id="container"></div>';
            map = new Cesium.Viewer('map');
            map.imageryLayers.removeAll();
            setTimeout(done);
        });
        afterEach((done) => {
            ReactDOM.unmountComponentAtNode(document.getElementById('container'));
            map.destroy();
            document.body.innerHTML = '';
            setTimeout(done);
        });
        it('creates the provider only when the layer becomes visible', () => {
            mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
            const errors = [];
            const options = { id: 'google', type: GOOGLE_TILE_LAYER_TYPE, name: 'ROADMAP', group: 'background', visibility: false };
            const render = (opts) => ReactDOM.render(<CesiumLayer type={GOOGLE_TILE_LAYER_TYPE} options={opts} map={map}
                onCreationError={(o) => errors.push(o)} onImageryLayersTreeUpdate={() => {}} />, document.getElementById('container'));
            const cmp = render(options);
            expect(cmp.layer).toBe(undefined);
            expect(mockAxios.history.post.length).toBe(0);
            expect(map.imageryLayers.length).toBe(0);
            render({ ...options, visibility: true });
            return waitFor(() => expect(map.imageryLayers.length).toBe(1))
                .then(() => {
                    expect(map.imageryLayers.get(0).imageryProvider instanceof Cesium.Google2DImageryProvider).toBe(true);
                    expect(mockAxios.history.post.length).toBe(1);
                    render(options);
                    expect(map.imageryLayers.length).toBe(1);
                    expect(map.imageryLayers.get(0).show).toBe(false);
                    expect(mockAxios.history.post.length).toBe(1);
                    expect(errors.length).toBe(0);
                });
        });
        it('waits for the API key of the rules without creation error (rules loaded after the map)', () => {
            removeConfigProp('apiKeys');
            const warn = expect.spyOn(console, 'warn');
            mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, SESSION_RESPONSE);
            const errors = [];
            const options = { id: 'google', type: GOOGLE_TILE_LAYER_TYPE, name: 'ROADMAP', group: 'background', visibility: true };
            const cmp = ReactDOM.render(<CesiumLayer type={GOOGLE_TILE_LAYER_TYPE} options={options} map={map}
                onCreationError={(opts) => errors.push(opts)} onImageryLayersTreeUpdate={() => {}} />, document.getElementById('container'));
            expect.restoreSpies();
            expect(warn.calls.length).toBe(1);
            expect(cmp.layer).toBe(undefined);
            expect(map.imageryLayers.length).toBe(0);
            // the rules arrive: refreshLayersOnRulesUpdateEpic sets requestRuleRefreshHash
            setConfigProp('requestsConfigurationRules', [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }]);
            ReactDOM.render(<CesiumLayer type={GOOGLE_TILE_LAYER_TYPE} options={{ ...options, requestRuleRefreshHash: 'hash-1' }} map={map}
                onCreationError={(opts) => errors.push(opts)} onImageryLayersTreeUpdate={() => {}} />, document.getElementById('container'));
            return waitFor(() => expect(map.imageryLayers.length).toBe(1))
                .then(() => {
                    expect(map.imageryLayers.get(0).imageryProvider instanceof Cesium.Google2DImageryProvider).toBe(true);
                    expect(mockAxios.history.post.length).toBe(1);
                    expect(mockAxios.history.post[0].params.key).toBe('RULE_KEY');
                    expect(errors.length).toBe(0);
                });
        });
    });
});
