/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import AxiosMockAdapter from 'axios-mock-adapter';

import axios from '../../libs/ajax';
import { getConfigProp, setConfigProp, removeConfigProp } from '../../utils/ConfigUtils';
import { setStore } from '../../utils/StateUtils';
import { GOOGLE_MAP_TILES_URL } from '../../utils/GoogleMapTilesUtils';
import { createSession, GOOGLE_TILE_LAYER_TYPE } from '../GoogleMapTiles';

const GOOGLE_RULE_PATTERN = '^https://tile\\.googleapis\\.com/';

const restoreConfigProp = (name, value) => {
    if (value === undefined) {
        removeConfigProp(name);
    } else {
        setConfigProp(name, value);
    }
};

describe('GoogleMapTiles API', () => {
    let previousApiKeys;
    let previousRules;
    let mockAxios;
    beforeEach(() => {
        previousApiKeys = getConfigProp('apiKeys');
        previousRules = getConfigProp('requestsConfigurationRules');
        removeConfigProp('requestsConfigurationRules');
        mockAxios = new AxiosMockAdapter(axios);
    });
    afterEach(() => {
        mockAxios.restore();
        setStore({});
        restoreConfigProp('apiKeys', previousApiKeys);
        restoreConfigProp('requestsConfigurationRules', previousRules);
    });

    it('GOOGLE_TILE_LAYER_TYPE is the layer type saved in the maps', () => {
        expect(GOOGLE_TILE_LAYER_TYPE).toBe('googletile');
    });

    describe('createSession', () => {
        it('rejects without API key', (done) => {
            removeConfigProp('apiKeys');
            createSession({ name: 'ROADMAP' })
                .then(() => done(new Error('should reject')))
                .catch((e) => {
                    expect(e.message).toContain('API key');
                    expect(mockAxios.history.post.length).toBe(0);
                    done();
                })
                .catch(done);
        });
        it('posts the session options with the API key', (done) => {
            setConfigProp('apiKeys', { googleMapTilesAPIKey: 'TILES_KEY' });
            const response = { session: 'SESSION', expiry: '1900000000', tileWidth: 256, tileHeight: 256, imageFormat: 'jpeg' };
            mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, response);
            createSession({ name: 'HYBRID', language: 'it-IT', region: 'IT' })
                .then((data) => {
                    expect(data).toEqual(response);
                    const request = mockAxios.history.post[0];
                    expect(request.params.key).toBe('TILES_KEY');
                    expect(JSON.parse(request.data)).toEqual({ mapType: 'satellite', layerTypes: ['layerRoadmap'], language: 'it-IT', region: 'IT' });
                    done();
                })
                .catch(done);
        });
        it('uses the key of the request configuration rule, sent only once as key parameter', (done) => {
            setConfigProp('apiKeys', { googleMapTilesAPIKey: 'TILES_KEY' });
            setConfigProp('requestsConfigurationRules', [
                { urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }
            ]);
            mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(200, { session: 'SESSION' });
            createSession({ name: 'ROADMAP' })
                .then(() => {
                    const request = mockAxios.history.post[0];
                    expect(request.params).toEqual({ key: 'RULE_KEY' });
                    done();
                })
                .catch(done);
        });
        it('rejects with the Google error message when the session request fails', (done) => {
            mockAxios.onPost(`${GOOGLE_MAP_TILES_URL}v1/createSession`).reply(403, { error: { message: 'API not enabled' } });
            createSession({ name: 'ROADMAP' }, 'WRONG_KEY')
                .then(() => done(new Error('should reject')))
                .catch((e) => {
                    expect(e instanceof Error).toBe(true);
                    expect(e.message).toBe('API not enabled');
                    done();
                })
                .catch(done);
        });
    });
});
