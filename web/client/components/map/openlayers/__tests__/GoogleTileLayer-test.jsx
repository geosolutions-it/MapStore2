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
import Map from 'ol/Map';
import View from 'ol/View';
import Google from 'ol/source/Google';
import { get as getProjection } from 'ol/proj';

import Layers from '../../../../utils/openlayers/Layers';
import { getConfigProp, setConfigProp, removeConfigProp } from '../../../../utils/ConfigUtils';
import OpenlayersLayer from '../Layer';
import '../plugins/GoogleTileLayer';
import { GOOGLE_TILE_LAYER_TYPE } from '../../../../api/GoogleMapTiles';

const SESSION_RESPONSE = {
    session: 'SESSION_TOKEN',
    expiry: `${Math.floor(Date.now() / 1000) + 14 * 24 * 3600}`,
    tileWidth: 256,
    tileHeight: 256,
    imageFormat: 'jpeg'
};

const jsonResponse = (body, ok = true, status = 200) => Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(body)
});

// waits for the first change of state of the source (ready or error)
const waitForState = (source) => new Promise((resolve) => {
    const check = () => {
        if (source.getState() !== 'loading') {
            resolve(source.getState());
            return;
        }
        source.once('change', check);
    };
    check();
});

const GOOGLE_RULE_PATTERN = '^https://tile\\.googleapis\\.com/';

describe('Openlayers googletile layer', () => {
    let previousApiKeys;
    let previousRules;
    let originalFetch;
    let fetchCalls;
    beforeEach(() => {
        previousApiKeys = getConfigProp('apiKeys');
        previousRules = getConfigProp('requestsConfigurationRules');
        removeConfigProp('requestsConfigurationRules');
        setConfigProp('apiKeys', { googleMapTilesAPIKey: 'TILES_KEY' });
        originalFetch = window.fetch;
        fetchCalls = [];
        window.fetch = (url, config) => {
            fetchCalls.push({ url, config });
            if (url.indexOf('createSession') !== -1) {
                return jsonResponse(SESSION_RESPONSE);
            }
            return jsonResponse({ copyright: 'Map data ©2026 Google' });
        };
    });
    afterEach(() => {
        expect.restoreSpies();
        window.fetch = originalFetch;
        [['apiKeys', previousApiKeys], ['requestsConfigurationRules', previousRules]].forEach(([name, value]) => {
            if (value === undefined) {
                removeConfigProp(name);
            } else {
                setConfigProp(name, value);
            }
        });
    });

    it('waits for the API key without creation error', () => {
        removeConfigProp('apiKeys');
        const warn = expect.spyOn(console, 'warn');
        let errors = 0;
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'ROADMAP', visibility: true, onError: () => errors++ });
        expect.restoreSpies();
        expect(layer).toBeTruthy();
        expect(layer.getSource() instanceof Google).toBe(false);
        expect(layer.getSource().get('googlePlaceholder')).toBe(true);
        expect(layer.getSource().get('googleMissingKey')).toBe(true);
        expect(warn.calls.length).toBe(1);
        expect(errors).toBe(0);
        expect(fetchCalls.length).toBe(0);
    });

    it('keeps a layer waiting for the API key until the rules change', () => {
        removeConfigProp('apiKeys');
        const warn = expect.spyOn(console, 'warn');
        const options = { name: 'ROADMAP', visibility: true };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, opacity: 0.5 }, options)).toBe(null);
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, name: 'SATELLITE' }, options)).toBe(null);
        expect.restoreSpies();
        expect(warn.calls.length).toBe(1);
        expect(fetchCalls.length).toBe(0);
    });

    it('creates the Google source with the key of the rule when the rules change', () => {
        removeConfigProp('apiKeys');
        const warn = expect.spyOn(console, 'warn');
        const options = { name: 'ROADMAP', visibility: true };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        expect.restoreSpies();
        expect(warn.calls.length).toBe(1);
        setConfigProp('requestsConfigurationRules', [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }]);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, requestRuleRefreshHash: 'hash-1' }, options);
        expect(newLayer).toBeTruthy();
        expect(newLayer).toNotBe(layer);
        expect(newLayer.getSource() instanceof Google).toBe(true);
        expect(fetchCalls.length).toBe(1);
        expect(fetchCalls[0].url).toContain('v1/createSession?key=RULE_KEY');
        newLayer.getSource().dispose();
    });

    it('creates a new session with the new key when the rules change', () => {
        setConfigProp('requestsConfigurationRules', [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }]);
        const options = { name: 'ROADMAP', visibility: true, requestRuleRefreshHash: 'hash-1' };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        const oldSource = layer.getSource();
        let disposed = false;
        oldSource.dispose = ((dispose) => function() {
            disposed = true;
            return dispose.apply(this, arguments);
        })(oldSource.dispose);
        setConfigProp('requestsConfigurationRules', [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'NEW_RULE_KEY' } }]);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, requestRuleRefreshHash: 'hash-2' }, options);
        expect(newLayer).toNotBe(layer);
        expect(disposed).toBe(true);
        expect(fetchCalls.length).toBe(2);
        expect(fetchCalls[0].url).toContain('key=RULE_KEY');
        expect(fetchCalls[1].url).toContain('key=NEW_RULE_KEY');
        newLayer.getSource().dispose();
    });

    it('creates the layer on update when there is no layer', () => {
        const options = { name: 'ROADMAP', visibility: true };
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, null, { ...options, opacity: 0.5 }, options);
        expect(newLayer).toBeTruthy();
        expect(newLayer.getSource() instanceof Google).toBe(true);
        newLayer.getSource().dispose();
    });

    it('does not create the session for hidden layers', () => {
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'ROADMAP', visibility: false });
        expect(layer).toBeTruthy();
        expect(layer.getVisible()).toBe(false);
        // empty placeholder source, needed by openlayers/Layer.jsx to listen the loading events
        expect(layer.getSource()).toBeTruthy();
        expect(layer.getSource() instanceof Google).toBe(false);
        expect(layer.getSource().get('googlePlaceholder')).toBe(true);
        expect(fetchCalls.length).toBe(0);
    });

    it('creates the session with the key and the preset options', (done) => {
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { id: 'google-hybrid', name: 'HYBRID', visibility: true, opacity: 0.5 });
        const source = layer.getSource();
        expect(source instanceof Google).toBe(true);
        expect(layer.get('msId')).toBe('google-hybrid');
        expect(layer.getOpacity()).toBe(0.5);
        waitForState(source)
            .then((state) => {
                expect(state).toBe('ready');
                expect(fetchCalls.length).toBe(1);
                expect(fetchCalls[0].url).toContain('v1/createSession?key=TILES_KEY');
                expect(JSON.parse(fetchCalls[0].config.body)).toEqual({
                    mapType: 'satellite',
                    layerTypes: ['layerRoadmap'],
                    language: 'en-US',
                    region: 'US'
                });
                const tileUrl = source.tileUrlFunction([3, 1, 2]);
                expect(tileUrl).toContain('/3/1/2?session=SESSION_TOKEN&key=TILES_KEY');
                source.dispose();
                done();
            })
            .catch(done);
    });

    it('adds the Google logo to the viewport attributions', (done) => {
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, { name: 'ROADMAP', visibility: true });
        const source = layer.getSource();
        waitForState(source)
            .then(() => {
                const getAttributions = source.getAttributions();
                expect(getAttributions.googleLogo).toBe(true);
                return getAttributions({
                    viewHints: [0, 0],
                    extent: [-1000000, -1000000, 1000000, 1000000],
                    viewState: { projection: getProjection('EPSG:3857'), resolution: 1000 }
                });
            })
            .then((attributions) => {
                expect(attributions).toContain('<img');
                expect(attributions).toContain('alt="Google"');
                expect(attributions).toContain('Map data ©2026 Google');
                source.dispose();
                done();
            })
            .catch(done);
    });

    it('calls onError when the session request fails', (done) => {
        window.fetch = () => jsonResponse({ error: { message: 'API not enabled' } }, false, 403);
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, {
            name: 'ROADMAP',
            visibility: true,
            onError: () => {
                try {
                    expect(layer.getSource().getState()).toBe('error');
                    expect(layer.getSource().getError().message).toBe('API not enabled');
                    done();
                } catch (e) {
                    done(e);
                }
            }
        });
    });

    it('returns a new layer with the Google source when a hidden layer becomes visible', () => {
        const options = { name: 'ROADMAP', visibility: false };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, visibility: true }, options);
        expect(newLayer).toBeTruthy();
        expect(newLayer).toNotBe(layer);
        expect(newLayer.getVisible()).toBe(true);
        expect(newLayer.getSource() instanceof Google).toBe(true);
        expect(fetchCalls.length).toBe(1);
        newLayer.getSource().dispose();
    });

    it('keeps the layer when only non session options change', () => {
        const options = { name: 'ROADMAP', visibility: true };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, opacity: 0.3, title: 'new title' }, options);
        expect(newLayer).toBe(null);
        expect(fetchCalls.length).toBe(1);
        layer.getSource().dispose();
    });

    it('keeps the placeholder when a hidden layer changes without becoming visible', () => {
        const options = { name: 'ROADMAP', visibility: false };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        expect(Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, title: 'new title' }, options)).toBe(null);
        expect(fetchCalls.length).toBe(0);
    });

    it('returns a new layer and disposes the old source when the session options change', () => {
        const options = { name: 'ROADMAP', visibility: true };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        const oldSource = layer.getSource();
        let disposed = false;
        oldSource.dispose = ((dispose) => function() {
            disposed = true;
            return dispose.apply(this, arguments);
        })(oldSource.dispose);
        const newLayer = Layers.updateLayer(GOOGLE_TILE_LAYER_TYPE, layer, { ...options, name: 'SATELLITE' }, options);
        expect(newLayer).toBeTruthy();
        expect(newLayer).toNotBe(layer);
        expect(newLayer.getSource() instanceof Google).toBe(true);
        expect(disposed).toBe(true);
        expect(fetchCalls.length).toBe(2);
        expect(JSON.parse(fetchCalls[1].config.body).mapType).toBe('satellite');
        newLayer.getSource().dispose();
    });

    it('disposes the source on remove', () => {
        const options = { name: 'ROADMAP', visibility: true };
        const layer = Layers.createLayer(GOOGLE_TILE_LAYER_TYPE, options);
        const source = layer.getSource();
        let disposed = false;
        source.dispose = ((dispose) => function() {
            disposed = true;
            return dispose.apply(this, arguments);
        })(source.dispose);
        Layers.removeLayer(GOOGLE_TILE_LAYER_TYPE, options, null, null, layer);
        expect(disposed).toBe(true);
    });

    describe('with the openlayers Layer component', () => {
        let map;
        beforeEach(() => {
            document.body.innerHTML = '<div id="map"></div><div id="container"></div>';
            map = new Map({ target: 'map', view: new View({ center: [0, 0], zoom: 2 }) });
        });
        afterEach(() => {
            ReactDOM.unmountComponentAtNode(document.getElementById('container'));
            map.setTarget(null);
            document.body.innerHTML = '';
        });
        it('adds a hidden background without errors and without session', () => {
            const options = { id: 'google', type: GOOGLE_TILE_LAYER_TYPE, name: 'ROADMAP', group: 'background', visibility: false };
            const cmp = ReactDOM.render(<OpenlayersLayer type={GOOGLE_TILE_LAYER_TYPE} options={options} map={map} />, document.getElementById('container'));
            expect(cmp.layer).toBeTruthy();
            expect(map.getLayers().getLength()).toBe(1);
            expect(fetchCalls.length).toBe(0);
        });
        it('replaces the layer when the background becomes visible', () => {
            const options = { id: 'google', type: GOOGLE_TILE_LAYER_TYPE, name: 'ROADMAP', group: 'background', visibility: false };
            const cmp = ReactDOM.render(<OpenlayersLayer type={GOOGLE_TILE_LAYER_TYPE} options={options} map={map} />, document.getElementById('container'));
            const hiddenLayer = cmp.layer;
            ReactDOM.render(<OpenlayersLayer type={GOOGLE_TILE_LAYER_TYPE} options={{ ...options, visibility: true }} map={map} />, document.getElementById('container'));
            expect(cmp.layer).toNotBe(hiddenLayer);
            expect(cmp.layer.getSource() instanceof Google).toBe(true);
            expect(map.getLayers().getLength()).toBe(1);
            expect(map.getLayers().item(0)).toBe(cmp.layer);
            expect(fetchCalls.length).toBe(1);
        });
        it('waits for the API key of the rules without creation error (rules loaded after the map)', () => {
            removeConfigProp('apiKeys');
            const warn = expect.spyOn(console, 'warn');
            const errors = [];
            const options = { id: 'google', type: GOOGLE_TILE_LAYER_TYPE, name: 'ROADMAP', group: 'background', visibility: true };
            const cmp = ReactDOM.render(<OpenlayersLayer type={GOOGLE_TILE_LAYER_TYPE} options={options} map={map}
                onCreationError={(opts) => errors.push(opts)} />, document.getElementById('container'));
            expect.restoreSpies();
            expect(warn.calls.length).toBe(1);
            expect(cmp.layer.getSource() instanceof Google).toBe(false);
            expect(map.getLayers().getLength()).toBe(1);
            // the rules arrive: refreshLayersOnRulesUpdateEpic sets requestRuleRefreshHash
            setConfigProp('requestsConfigurationRules', [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }]);
            ReactDOM.render(<OpenlayersLayer type={GOOGLE_TILE_LAYER_TYPE} options={{ ...options, requestRuleRefreshHash: 'hash-1' }} map={map}
                onCreationError={(opts) => errors.push(opts)} />, document.getElementById('container'));
            expect(cmp.layer.getSource() instanceof Google).toBe(true);
            expect(map.getLayers().getLength()).toBe(1);
            expect(map.getLayers().item(0)).toBe(cmp.layer);
            expect(fetchCalls.length).toBe(1);
            expect(fetchCalls[0].url).toContain('key=RULE_KEY');
            expect(errors.length).toBe(0);
        });
    });
});
