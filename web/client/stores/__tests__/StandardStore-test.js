
/**
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import MockAdapter from 'axios-mock-adapter';

import axios from '../../libs/ajax';
import createStore from "../StandardStore";
import { Observable } from 'rxjs';
import { standardEpics, standardReducers, standardRootReducerFunc } from "../defaultOptions";
import {LOAD_MAP_CONFIG, configureMap} from "../../actions/config";
import { UPDATE_LAYER_DIMENSION_DATA } from '../../actions/dimension';
import mapInfoReducers from "../../reducers/mapInfo";
import browserReducers from "../../reducers/browser";
import { CHANGE_BROWSER_PROPERTIES } from '../../actions/browser';
import { setApi, getApi, getItemKey } from '../../api/userPersistedStorage';
import securityReducer from '../../reducers/security';

describe('Test StandardStore', () => {
    it('storeOpts notify is true by default', () => {
        const store = createStore({}, {}, /* storeOpts */{});
        expect(store.addActionListener).toBeTruthy();
    });
    it('addActionListener is not available if storeOpts notify is false', () => {
        const store = createStore({}, {}, /* storeOpts */{ notify: false });
        expect(store.addActionListener).toBeFalsy();
    });
    it('appEpics override standard epics', (done) => {

        const store = createStore({
            appEpics: {
                loadMapConfigAndConfigureMap: ($action) =>
                    $action.ofType(LOAD_MAP_CONFIG).switchMap(() => Observable.of({type: "PONG"}))
            }
        });
        let actions = 0;
        store.addActionListener((action) => {
            actions++;
            if (actions === 2) {
                expect(action.type).toBe("PONG");
                done();
            }
        });
        store.dispatch({
            type: LOAD_MAP_CONFIG
        });
    });
    it("tests that mobile overrides don't merge on desktop", () => {
        const store = createStore({
            initialState: {
                defaultState: {
                    mapInfo: {
                        enabled: true,
                        highlight: true
                    }
                },
                mobile: { // This has been duplicated from product/appConfig.js
                    mapInfo: {enabled: true, infoFormat: 'application/json' },
                    mousePosition: {enabled: true, crs: "EPSG:4326", showCenter: true}
                }
            },
            appReducers: {
                mapInfo: mapInfoReducers,
                browser: browserReducers
            },
            rootReducerFunc: standardRootReducerFunc
        });

        store.dispatch({
            type: CHANGE_BROWSER_PROPERTIES,
            newProperties: {
                mobile: false
            }
        });

        const state = store.getState();
        expect(state.browser.mobile).toBe(false);
        expect(state.mapInfo.enabled).toBe(true);
        expect(state.mapInfo.highlight).toBe(true);
        expect(state.mapInfo.infoFormat).toBe(undefined);
    });
    it("tests that mobile-specific state overrides merge deeply", () => {
        const store = createStore({
            initialState: {
                defaultState: {
                    mapInfo: {
                        highlight: true
                    }
                },
                mobile: { // This has been duplicated from product/appConfig.js
                    mapInfo: {
                        enabled: true,
                        infoFormat: 'application/json'
                    },
                    mousePosition: {
                        enabled: true,
                        crs: "EPSG:4326",
                        showCenter: true
                    }
                }
            },
            appReducers: {
                mapInfo: mapInfoReducers,
                browser: browserReducers
            },
            rootReducerFunc: standardRootReducerFunc
        });

        store.dispatch({
            type: CHANGE_BROWSER_PROPERTIES,
            newProperties: {
                mobile: true
            }
        });

        const state = store.getState();
        expect(state.browser.mobile).toBe(true);
        expect(state.mapInfo.enabled).toBe(true);
        expect(state.mapInfo.highlight).toBe(true);
        expect(state.mapInfo.infoFormat).toBe("application/json");
    });
    it('dimension data received before the Timeline plugin is loaded is stored', (done) => {
        const mockAxios = new MockAdapter(axios);
        mockAxios.onGet('/multidim').reply(200, `<?xml version="1.0" encoding="UTF-8"?><Domains xmlns="http://gs-stable.geosolutionsgroup.com/share/wmts-multidim/wmts_multi_dimensional.xsd" xmlns:ows="http://www.opengis.net/ows/1.1" version="1.1">
            <DimensionDomain>
                <ows:Identifier>time</ows:Identifier>
                <Domain>2000-01-01T00:00:00.000Z--2020-01-01T00:00:00.000Z</Domain>
                <Size>2</Size>
            </DimensionDomain>
        </Domains>`);
        const store = createStore({
            appReducers: standardReducers,
            appEpics: standardEpics,
            rootReducerFunc: standardRootReducerFunc
        }, {}, { noRouter: true });
        store.addActionListener(({ type }) => {
            if (type !== UPDATE_LAYER_DIMENSION_DATA) {
                return;
            }
            // wait for the state update
            setTimeout(() => {
                mockAxios.restore();
                try {
                    const { dimension } = store.getState();
                    expect(dimension?.currentTime).toBe('2010-01-01T00:00:00.000Z');
                    expect(dimension?.data?.time?.timeLayer?.domain).toBe('2000-01-01T00:00:00.000Z--2020-01-01T00:00:00.000Z');
                    done();
                } catch (e) {
                    done(e);
                }
            });
        });
        store.dispatch(configureMap({
            version: 2,
            map: {
                center: { x: 0, y: 0, crs: 'EPSG:4326' },
                zoom: 5,
                projection: 'EPSG:900913',
                layers: [{
                    id: 'timeLayer',
                    name: 'timeLayer',
                    type: 'wms',
                    url: '/wms',
                    visibility: true,
                    dimensions: [{
                        name: 'time',
                        source: { type: 'multidim-extension', url: '/multidim' }
                    }]
                }]
            },
            dimensionData: { currentTime: '2010-01-01T00:00:00.000Z' }
        }));
    });
});

describe('Test StandardStore persist - authHeader not stored', () => {
    const PERSIST_KEY = getItemKey('persistence', 'security');

    beforeEach(() => {
        setApi('memoryStorage');
        getApi().removeItem(PERSIST_KEY);
    });
    afterEach(() => {
        getApi().removeItem(PERSIST_KEY);
    });

    it('authHeader is not written to storage when security state is saved', (done) => {
        const store = createStore(
            { appReducers: { security: securityReducer } },
            {},
            { persist: { whitelist: ['security'] } }
        );
        store.dispatch({ type: 'TEST_ACTION' });
        setTimeout(() => {
            const stored = JSON.parse(getApi().getItem(PERSIST_KEY) || '{}');
            expect(stored.authHeader).toBe(undefined);
            done();
        }, 50);
    });

    it('authHeader already in storage is cleaned up on store initialization', () => {
        getApi().setItem(PERSIST_KEY, JSON.stringify({ user: { name: 'test' }, authHeader: 'Basic dGVzdA==' }));
        createStore(
            { appReducers: { security: securityReducer } },
            {},
            { persist: { whitelist: ['security'] } }
        );
        const stored = JSON.parse(getApi().getItem(PERSIST_KEY) || '{}');
        expect(stored.authHeader).toBe(undefined);
        expect(stored.user).toEqual({ name: 'test' });
    });

    it('authHeader is not present in initial state loaded from storage', () => {
        getApi().setItem(PERSIST_KEY, JSON.stringify({ user: { name: 'test' }, authHeader: 'Basic dGVzdA==' }));
        const store = createStore(
            { appReducers: { security: securityReducer } },
            {},
            { persist: { whitelist: ['security'] } }
        );
        expect(store.getState().security?.authHeader).toBe(undefined);
        expect(store.getState().security?.user).toEqual({ name: 'test' });
    });
});
