/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';

import { testEpic, addTimeoutEpic, TEST_TIMEOUT } from './epicTestUtils';
import { refreshLayersOnRulesUpdateEpic } from '../security';
import { loadRequestsRules, updateRequestsRules } from '../../actions/security';
import { CHANGE_LAYER_PROPERTIES } from '../../actions/layers';
import { GOOGLE_TILE_LAYER_TYPE } from '../../api/GoogleMapTiles';

describe('security epics', () => {
    it('refreshLayersOnRulesUpdateEpic refreshes the layers a changed rule applies to', (done) => {
        const rules = [
            { urlPattern: '^\\/geoserver\\/', params: { authkey: '${securityToken}' } },
            { urlPattern: '^https://gs\\.example\\.com/geoserver/', headers: { Authorization: 'Bearer service-token' } }
        ];
        const state = {
            security: { previousRules: [] },
            layers: {
                flat: [
                    { id: 'relative', url: '/geoserver/wms' },
                    { id: 'absolute', url: `${window.location.origin}/geoserver/wms` },
                    { id: 'named-host', url: ['https://tiles.example.net/wms', 'https://gs.example.com/geoserver/wms'] },
                    { id: 'other-host', url: 'https://tiles.example.net/geoserver/wms' },
                    { id: 'no-url' }
                ]
            }
        };
        testEpic(addTimeoutEpic(refreshLayersOnRulesUpdateEpic, 50), 4, loadRequestsRules(rules), actions => {
            expect(actions.map(({ type }) => type)).toEqual([CHANGE_LAYER_PROPERTIES, CHANGE_LAYER_PROPERTIES, CHANGE_LAYER_PROPERTIES, TEST_TIMEOUT]);
            expect(actions.slice(0, 3).map(({ layer }) => layer)).toEqual(['relative', 'absolute', 'named-host']);
            done();
        }, state);
    });
    describe('googletile layers (Google Map Tiles API)', () => {
        const googleRule = { urlPattern: '^https://tile\\.googleapis\\.com/', params: { key: 'RULE_KEY' } };
        const geoserverRule = { urlPattern: '^\\/geoserver\\/', params: { authkey: '${securityToken}' } };
        const layers = {
            flat: [
                { id: 'google-hybrid', type: GOOGLE_TILE_LAYER_TYPE, name: 'HYBRID', group: 'background' },
                { id: 'google-roadmap', type: GOOGLE_TILE_LAYER_TYPE, name: 'ROADMAP', group: 'background' },
                { id: 'wms', type: 'wms', url: '/geoserver/wms' },
                { id: 'osm', type: 'osm', source: 'osm', group: 'background' }
            ]
        };
        it('refreshes the googletile layers when the Google Map Tiles rule is added', (done) => {
            const state = { security: { previousRules: [geoserverRule] }, layers };
            testEpic(addTimeoutEpic(refreshLayersOnRulesUpdateEpic, 50), 3, updateRequestsRules([geoserverRule, googleRule]), actions => {
                expect(actions.map(({ type }) => type)).toEqual([CHANGE_LAYER_PROPERTIES, CHANGE_LAYER_PROPERTIES, TEST_TIMEOUT]);
                expect(actions.slice(0, 2).map(({ layer }) => layer)).toEqual(['google-hybrid', 'google-roadmap']);
                actions.slice(0, 2).forEach(({ newProperties }) => expect(newProperties.requestRuleRefreshHash).toExist());
                done();
            }, state);
        });
        it('refreshes the googletile layers when the Google Map Tiles rule changes or is removed', (done) => {
            const state = { security: { previousRules: [googleRule] }, layers };
            testEpic(addTimeoutEpic(refreshLayersOnRulesUpdateEpic, 50), 3, updateRequestsRules([{ ...googleRule, params: { key: 'NEW_KEY' } }]), actions => {
                expect(actions.slice(0, 2).map(({ layer }) => layer)).toEqual(['google-hybrid', 'google-roadmap']);
                expect(actions[2].type).toBe(TEST_TIMEOUT);
                testEpic(addTimeoutEpic(refreshLayersOnRulesUpdateEpic, 50), 3, updateRequestsRules([]), removedActions => {
                    expect(removedActions.slice(0, 2).map(({ layer }) => layer)).toEqual(['google-hybrid', 'google-roadmap']);
                    expect(removedActions[2].type).toBe(TEST_TIMEOUT);
                    done();
                }, state);
            }, state);
        });
        it('does not refresh the googletile layers when other rules change', (done) => {
            const state = { security: { previousRules: [googleRule] }, layers };
            testEpic(addTimeoutEpic(refreshLayersOnRulesUpdateEpic, 50), 2, updateRequestsRules([googleRule, geoserverRule]), actions => {
                expect(actions.map(({ type }) => type)).toEqual([CHANGE_LAYER_PROPERTIES, TEST_TIMEOUT]);
                expect(actions[0].layer).toBe('wms');
                done();
            }, state);
        });
    });
});
