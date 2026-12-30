/*
 * Copyright 2019, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import axios from '../../libs/ajax';
import ConfigUtils from '../../utils/ConfigUtils';
import { getRegGeoserverRule, REG_GEOSERVER_RULE } from '../../utils/LayersUtils';
import PluginsUtils from '../../utils/PluginsUtils';
import { PERSISTED_STORE_NAME } from '../../utils/StateUtils';
import { getToken } from '../../utils/SecurityUtils';
import { CHANGE_BROWSER_PROPERTIES } from '../../actions/browser';
import { MAP_CONFIG_LOADED } from '../../actions/config';
import { LOCAL_CONFIG_LOADED } from '../../actions/localConfig';
import { LOAD_REQUESTS_RULES, LOGOUT, REFRESH_SUCCESS, UPDATE_REQUESTS_RULES, loginSuccess } from '../../actions/security';
import MapStore2 from '../MapStore2';
import { createApiBridge } from '../createApiBridge';

const baseResourceConfig = {
    version: 2,
    map: {
        center: { x: 0, y: 0, crs: 'EPSG:4326' },
        zoom: 2,
        layers: []
    }
};

describe('MapStore2 API', () => {
    let instance = null;

    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        ConfigUtils.setLocalConfigurationFile('base/web/client/test-resources/localConfig.json');
        ConfigUtils.setConfigProp('translationsPath', 'base/web/client/translations');
        setTimeout(done);
    });

    afterEach((done) => {
        if (instance) {
            instance.destroy();
            instance = null;
        }
        ConfigUtils.setLocalConfigurationFile('localConfig.json');
        ConfigUtils.setConfigProp('translationsPath', 'translations');
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('exposes only create on MapStore2 without legacy static helpers', () => {
        expect(MapStore2.create).toBeA('function');
        expect(MapStore2.onAction).toNotExist();
        expect(MapStore2.offAction).toNotExist();
        expect(MapStore2.onStateChange).toNotExist();
        expect(MapStore2.offStateChange).toNotExist();
        expect(MapStore2.triggerAction).toNotExist();
        expect(MapStore2.withPlugins).toNotExist();
        expect(MapStore2.buildPluginsCfg).toNotExist();
        expect(MapStore2.getParamFromRequest).toNotExist();
        expect(MapStore2.loadConfigFromStorage).toNotExist();
    });

    it('throws a clear error for unsupported resourceType or missing container', () => {
        expect(() => {
            MapStore2.create('container', { resourceType: 'dashboard' });
        }).toThrow(/Unsupported resourceType "dashboard"/);
        expect(() => {
            MapStore2.create('container', { resourceType: '' });
        }).toThrow(/Unsupported resourceType ""/);
        expect(() => {
            MapStore2.create('missing-container', {});
        }).toThrow(/container not found/i);
    });

    it('accepts an HTMLElement container and skips localConfig.json and version.txt fetch by default', (done) => {
        const axiosGetSpy = expect.spyOn(axios, 'get').andCallThrough();
        const domEl = document.getElementById('container');

        instance = MapStore2.create(domEl, {
            resourceConfig: baseResourceConfig,
            localConfig: { plugins: [] }
        });

        instance.ready.then(() => {
            const fetchedUrls = axiosGetSpy.calls.map((c) => String(c.arguments[0]));
            expect(fetchedUrls.some((u) => u.indexOf('localConfig.json') !== -1)).toBe(false);
            expect(fetchedUrls.some((u) => u.indexOf('version.txt') !== -1)).toBe(false);
            expect(fetchedUrls.some((u) => u.indexOf('print/info.json') !== -1)).toBe(false);
            axiosGetSpy.restore();
            done();
        }).catch((err) => {
            axiosGetSpy.restore();
            done(err);
        });
    });

    it('enables printing when PrintPlugin is configured and loads version when loadVersion is set', (done) => {
        const axiosGetSpy = expect.spyOn(axios, 'get').andCallThrough();
        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            loadVersion: 'base/web/client/test-resources/version.txt',
            localConfig: {
                printUrl: 'base/web/client/test-resources/print.json',
                plugins: ['PrintPlugin']
            }
        });

        instance.ready.then(() => {
            const fetchedUrls = axiosGetSpy.calls.map((c) => String(c.arguments[0]));
            expect(fetchedUrls.indexOf('base/web/client/test-resources/version.txt')).toBeGreaterThan(-1);
            expect(fetchedUrls.indexOf('base/web/client/test-resources/print.json')).toBeGreaterThan(-1);
            axiosGetSpy.restore();
            done();
        }).catch((err) => {
            axiosGetSpy.restore();
            done(err);
        });
    });

    it('keeps pre-ready setSecurityToken after initial securityToken', (done) => {
        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            localConfig: { plugins: [] },
            securityToken: 'initial-token'
        });

        const tokensSeen = [];
        instance.onStateChange((sec) => {
            if (sec?.token) {
                tokensSeen.push(sec.token);
            }
        }, (s) => s.security);
        instance.setSecurityToken('override-token');

        instance.ready.then(() => {
            setTimeout(() => {
                expect(tokensSeen.every((t) => t === '***')).toBe(true);
                expect(instance.getState().security.token).toBe('***');
                expect(getToken()).toBe('override-token');
                done();
            }, 20);
        }).catch(done);
    });

    it('enforces single instance until destroy() is called', () => {
        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            localConfig: { plugins: [] }
        });
        expect(() => {
            MapStore2.create('container', { resourceConfig: baseResourceConfig, localConfig: { plugins: [] } });
        }).toThrow(/already active/i);

        instance.destroy();
        instance = null;

        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            localConfig: { plugins: [] }
        });
        expect(instance).toExist();
    });

    it('destroy() unmounts the map before clearing credentials', (done) => {
        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            localConfig: { plugins: [] },
            securityToken: 'secret-token-123'
        });
        instance.ready.then(() => {
            const store = ConfigUtils.getConfigProp(PERSISTED_STORE_NAME);
            const originalDispatch = store.dispatch;
            const dispatched = [];
            expect.spyOn(store, 'dispatch').andCall((action) => {
                dispatched.push({ type: action.type, containerHTML: document.getElementById('container').innerHTML });
                return originalDispatch(action);
            });

            instance.destroy();
            instance = null;
            expect.restoreSpies();

            const logoutCall = dispatched.find((d) => d.type === LOGOUT);
            const rulesCall = dispatched.find((d) => d.type === UPDATE_REQUESTS_RULES);
            expect(logoutCall).toExist();
            expect(rulesCall).toExist();
            expect(logoutCall.containerHTML).toBe('');
            expect(rulesCall.containerHTML).toBe('');
            done();
        }).catch(done);
    });

    it('resolves instance.ready, flushes buffered triggerAction, and restores ConfigUtils on destroy', (done) => {
        const prevProxy = ConfigUtils.getConfigProp('proxyUrl');
        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            regGeoserverRule: /\/custom-gs\//,
            localConfig: {
                proxyUrl: '/custom-proxy/?url=',
                originalUrl: 'https://example.com/map/1',
                requestsConfigurationRules: [{
                    urlPattern: '^https://maps\\.example\\.com/geoserver/',
                    headers: { Authorization: 'Bearer ${securityToken}' }
                }],
                plugins: []
            },
            securityToken: 'secret-token-123'
        });

        expect(instance.getState()).toBe(undefined);
        expect(getRegGeoserverRule().source).toBe('\\/custom-gs\\/');

        const captured = [];
        instance.onAction('CUSTOM_BUFFERED_ACTION', (action) => captured.push(action));
        instance.triggerAction({ type: 'CUSTOM_BUFFERED_ACTION', payload: 42 });
        expect(captured.length).toBe(0);

        instance.ready.then(() => {
            setTimeout(() => {
                expect(captured.length).toBe(1);
                expect(captured[0].payload).toBe(42);
                expect(ConfigUtils.getConfigProp(PERSISTED_STORE_NAME)).toExist();
                expect(ConfigUtils.getConfigProp('originalUrl')).toBe('https://example.com/map/1');

                const ref = instance;
                ref.destroy();
                instance = null;

                expect(ref.getState()).toBe(undefined);
                expect(document.getElementById('container').innerHTML).toBe('');
                expect(ConfigUtils.getConfigProp(PERSISTED_STORE_NAME)).toNotExist();
                expect(ConfigUtils.getConfigProp('requestsConfigurationRules')).toNotExist();
                expect(ConfigUtils.getConfigProp('originalUrl')).toNotExist();
                expect(ConfigUtils.getConfigProp('proxyUrl')).toBe(prevProxy);
                expect(getRegGeoserverRule()).toBe(REG_GEOSERVER_RULE);
                done();
            }, 20);
        });
    });

    it('supports onAction, offAction, wildcard, onStateChange, offStateChange, and catches listener/selector errors', (done) => {
        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            localConfig: { plugins: [] }
        });

        let removedStateCalls = 0;
        let activeStateCalls = 0;
        const removedStateListener = () => {
            removedStateCalls++;
        };
        const activeStateListener = () => {
            activeStateCalls++;
        };
        const deactivatedListener = () => expect(true).toBe(false);

        instance.onAction(CHANGE_BROWSER_PROPERTIES, () => {
            throw new Error('host action listener error');
        });
        instance.onAction(LOCAL_CONFIG_LOADED, deactivatedListener);
        instance.offAction(LOCAL_CONFIG_LOADED, deactivatedListener);

        const wildcardTypes = [];
        instance.onAction('*', (action) => wildcardTypes.push(action.type));

        instance.onStateChange(() => {
            throw new Error('host state listener error');
        });
        instance.onStateChange(() => {}, () => {
            throw new Error('host selector error');
        });
        instance.onStateChange(removedStateListener, (state) => state.map?.present);
        instance.offStateChange(removedStateListener);
        instance.onStateChange(activeStateListener, (state) => state.map?.present);

        instance.ready.then(() => {
            expect(removedStateCalls).toBe(0);
            expect(activeStateCalls).toBeGreaterThan(0);
            expect(wildcardTypes.indexOf(MAP_CONFIG_LOADED)).toBeGreaterThan(-1);
            done();
        });
    });

    it('masks security tokens and request rule headers in getState, onStateChange, and onAction', (done) => {
        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            localConfig: {
                plugins: [],
                requestsConfigurationRules: [{
                    urlPattern: '^https://maps\\.example\\.com/',
                    headers: { Authorization: 'Bearer ${securityToken}', 'X-Api-Key': 'raw-key' }
                }]
            },
            securityToken: 'initial-secret-token'
        });

        const seenActions = [];
        instance.onAction('*', (action) => seenActions.push(action));

        const seenStateTokens = [];
        instance.onStateChange((sec) => {
            if (sec) {
                seenStateTokens.push(sec.token);
            }
        }, (state) => state.security);

        instance.ready.then(() => {
            instance.setSecurityToken('rotated-secret-token');
            instance.setRequestsConfigurationRules([{
                urlPattern: '^https://other\\.example\\.com/',
                headers: { 'X-Custom': 'secret-header' }
            }]);

            const state = instance.getState();
            expect(state.security.token).toBe('***');
            expect(state.security.rules[0].headers['X-Custom']).toBe('***');
            expect(state.localConfig.requestsConfigurationRules[0].headers.Authorization).toBe('***');

            expect(seenStateTokens.every((t) => !t || t === '***')).toBe(true);

            const localLoaded = seenActions.find((a) => a.type === LOCAL_CONFIG_LOADED);
            expect(localLoaded.config.requestsConfigurationRules[0].headers.Authorization).toBe('***');

            const loadRules = seenActions.find((a) => a.type === LOAD_REQUESTS_RULES);
            expect(loadRules.rules[0].headers['X-Api-Key']).toBe('***');

            const updateRules = seenActions.find((a) => a.type === UPDATE_REQUESTS_RULES);
            expect(updateRules.rules[0].headers['X-Custom']).toBe('***');

            const refreshActs = seenActions.filter((a) => a.type === REFRESH_SUCCESS);
            expect(refreshActs.length).toBeGreaterThan(0);
            refreshActs.forEach((a) => expect(a.userDetails.access_token).toBe('***'));
            done();
        });
    });

    it('loads in-memory extensions registry without extensions.json fetch before ready', (done) => {
        const axiosGetSpy = expect.spyOn(axios, 'get').andCallThrough();
        const loadPluginSpy = expect.spyOn(PluginsUtils, 'loadPlugin').andReturn(Promise.resolve({
            name: 'FakeExt',
            plugin: {
                'default': {
                    name: 'FakeExt',
                    component: () => null,
                    reducers: {},
                    epics: {}
                }
            }
        }));

        instance = MapStore2.create('container', {
            resourceConfig: baseResourceConfig,
            localConfig: { plugins: [] },
            extensions: {
                FakeExt: {
                    bundle: 'https://cdn.example.com/fake-ext/index.js',
                    translations: 'https://cdn.example.com/fake-ext/translations'
                }
            }
        });

        instance.ready.then(() => {
            expect(loadPluginSpy).toHaveBeenCalledWith('https://cdn.example.com/fake-ext/index.js', 'FakeExt');
            const extensionsFetch = axiosGetSpy.calls.some((call) => String(call.arguments[0]).indexOf('extensions.json') !== -1);
            expect(extensionsFetch).toBe(false);
            axiosGetSpy.restore();
            loadPluginSpy.restore();
            done();
        }).catch((err) => {
            axiosGetSpy.restore();
            loadPluginSpy.restore();
            done(err);
        });
    });

    it('supports headless createApiBridge attached to an external store and masks login actions', () => {
        const listeners = [];
        const subscribers = [];
        const state = { security: { token: 'top-secret' } };
        const store = {
            getState: () => state,
            subscribe: (fn) => {
                subscribers.push(fn);
                return () => {};
            },
            addActionListener: (fn) => listeners.push(fn),
            dispatch: (action) => {
                listeners.forEach((fn) => fn(action));
                subscribers.forEach((fn) => fn());
            },
            storeManager: {
                addEpics: () => {},
                unmuteEpics: () => {},
                muteEpics: () => {}
            }
        };

        const bridge = createApiBridge();
        expect(bridge.getState()).toBe(undefined);
        const received = [];
        bridge.onAction('*', (a) => received.push(a));
        bridge.attach(store);

        expect(bridge.getState().security.token).toBe('***');
        store.dispatch(loginSuccess({ User: { name: 'alice' }, access_token: 'secret-access' }, 'basic'));
        expect(received[0].userDetails.access_token).toBe('***');
        bridge.destroy();
        expect(bridge.getState()).toBe(undefined);
    });
});
