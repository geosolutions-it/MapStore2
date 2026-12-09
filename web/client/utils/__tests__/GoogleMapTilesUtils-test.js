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
import { getConfigProp, setConfigProp, removeConfigProp } from '../ConfigUtils';
import { setStore } from '../StateUtils';
import {
    getGoogleMapTilesAPIKey,
    getGoogleMapTilesAPIKeyFromRules,
    getSessionOptions,
    isSessionChanged,
    isGoogleKeyRefreshed,
    createSession,
    GOOGLE_MAP_TILES_URL
} from '../GoogleMapTilesUtils';

const GOOGLE_RULE_PATTERN = '^https://tile\\.googleapis\\.com/';

const restoreConfigProp = (name, value) => {
    if (value === undefined) {
        removeConfigProp(name);
    } else {
        setConfigProp(name, value);
    }
};

describe('GoogleMapTilesUtils', () => {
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

    describe('getGoogleMapTilesAPIKey', () => {
        it('returns undefined without keys', () => {
            removeConfigProp('apiKeys');
            expect(getGoogleMapTilesAPIKey()).toBe(undefined);
        });
        it('prefers googleMapTilesAPIKey over googleAPIKey', () => {
            setConfigProp('apiKeys', { googleMapTilesAPIKey: 'TILES_KEY', googleAPIKey: 'GENERIC_KEY' });
            expect(getGoogleMapTilesAPIKey()).toBe('TILES_KEY');
        });
        it('falls back to googleAPIKey', () => {
            setConfigProp('apiKeys', { googleAPIKey: 'GENERIC_KEY' });
            expect(getGoogleMapTilesAPIKey()).toBe('GENERIC_KEY');
        });
        it('prefers the key of the request configuration rule in localConfig over apiKeys', () => {
            setConfigProp('apiKeys', { googleMapTilesAPIKey: 'TILES_KEY', googleAPIKey: 'GENERIC_KEY' });
            setConfigProp('requestsConfigurationRules', [
                { urlPattern: '.*geoserver.*', params: { authkey: '${securityToken}' } },
                { urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'RULE_KEY' } }
            ]);
            expect(getGoogleMapTilesAPIKeyFromRules()).toBe('RULE_KEY');
            expect(getGoogleMapTilesAPIKey()).toBe('RULE_KEY');
        });
        it('reads the key of the request configuration rule from the state (e.g. GeoNode reqrules)', () => {
            setConfigProp('requestsConfigurationRules', [
                { urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'CONFIG_RULE_KEY' } }
            ]);
            setStore({
                getState: () => ({
                    security: { rules: [{ urlPattern: GOOGLE_RULE_PATTERN, params: { key: 'STATE_RULE_KEY' } }] }
                })
            });
            expect(getGoogleMapTilesAPIKey()).toBe('STATE_RULE_KEY');
        });
        it('ignores rules without key, with unresolved placeholders or not matching the Google Map Tiles API', () => {
            setConfigProp('apiKeys', { googleMapTilesAPIKey: 'TILES_KEY' });
            setConfigProp('requestsConfigurationRules', [
                { urlPattern: '^https://other\\.example\\.com/', params: { key: 'OTHER_KEY' } }
            ]);
            expect(getGoogleMapTilesAPIKeyFromRules()).toBe(undefined);
            expect(getGoogleMapTilesAPIKey()).toBe('TILES_KEY');
            setConfigProp('requestsConfigurationRules', [
                { urlPattern: GOOGLE_RULE_PATTERN, params: { key: '${apiKey}' } }
            ]);
            expect(getGoogleMapTilesAPIKeyFromRules()).toBe(undefined);
            expect(getGoogleMapTilesAPIKey()).toBe('TILES_KEY');
            setConfigProp('requestsConfigurationRules', [
                { urlPattern: GOOGLE_RULE_PATTERN, params: { apikey: 'ALIAS_KEY' } }
            ]);
            expect(getGoogleMapTilesAPIKeyFromRules()).toBe(undefined);
            expect(getGoogleMapTilesAPIKey()).toBe('TILES_KEY');
        });
    });

    describe('isGoogleKeyRefreshed', () => {
        it('is true only when requestRuleRefreshHash changes', () => {
            expect(isGoogleKeyRefreshed({ name: 'SATELLITE' }, { name: 'SATELLITE' })).toBe(false);
            expect(isGoogleKeyRefreshed({ requestRuleRefreshHash: 'A' }, { requestRuleRefreshHash: 'A' })).toBe(false);
            expect(isGoogleKeyRefreshed({ requestRuleRefreshHash: 'B' }, { requestRuleRefreshHash: 'A' })).toBe(true);
            expect(isGoogleKeyRefreshed({ requestRuleRefreshHash: 'A' }, {})).toBe(true);
        });
    });

    describe('getSessionOptions', () => {
        it('defaults to roadmap with en-US language and US region', () => {
            expect(getSessionOptions({})).toEqual({ mapType: 'roadmap', language: 'en-US', region: 'US' });
        });
        it('applies the name presets', () => {
            expect(getSessionOptions({ name: 'ROADMAP' })).toEqual({ mapType: 'roadmap', language: 'en-US', region: 'US' });
            expect(getSessionOptions({ name: 'SATELLITE' })).toEqual({ mapType: 'satellite', language: 'en-US', region: 'US' });
            expect(getSessionOptions({ name: 'HYBRID' })).toEqual({ mapType: 'satellite', layerTypes: ['layerRoadmap'], language: 'en-US', region: 'US' });
            expect(getSessionOptions({ name: 'TERRAIN' })).toEqual({ mapType: 'terrain', layerTypes: ['layerRoadmap'], language: 'en-US', region: 'US' });
        });
        it('accepts lower case preset names', () => {
            expect(getSessionOptions({ name: 'hybrid' }).layerTypes).toEqual(['layerRoadmap']);
        });
        it('explicit options override the preset', () => {
            expect(getSessionOptions({ name: 'HYBRID', mapType: 'roadmap', layerTypes: ['layerTraffic'], language: 'it-IT', region: 'IT' }))
                .toEqual({ mapType: 'roadmap', layerTypes: ['layerTraffic'], language: 'it-IT', region: 'IT' });
        });
        it('keeps only the defined session options', () => {
            const sessionOptions = getSessionOptions({ name: 'ROADMAP', title: 'Google', group: 'background', highDpi: true, scale: undefined });
            expect(sessionOptions).toEqual({ mapType: 'roadmap', language: 'en-US', region: 'US', highDpi: true });
        });
    });

    describe('isSessionChanged', () => {
        it('is false when only non session options change', () => {
            expect(isSessionChanged({ name: 'SATELLITE', opacity: 0.5, visibility: true }, { name: 'SATELLITE', opacity: 1 })).toBe(false);
        });
        it('is true when the preset or a session option changes', () => {
            expect(isSessionChanged({ name: 'SATELLITE' }, { name: 'HYBRID' })).toBe(true);
            expect(isSessionChanged({ name: 'SATELLITE', language: 'it-IT' }, { name: 'SATELLITE' })).toBe(true);
        });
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
