/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import autorefresh from '../autorefresh';
import { autoRefreshStart, autoRefreshStop, autoRefreshPause, autoRefreshUpdated, autoRefreshInit, autoRefreshDestroy } from '../../actions/autorefresh';
import { LOAD_MAP_CONFIG, LOAD_NEW_MAP, configureMap, mapSaved } from '../../../../actions/config';
import { DASHBOARD_RESET, LOAD_DASHBOARD, dashboardLoaded, dashboardSaved } from '../../../../actions/dashboard';
import { LOCATION_CHANGE } from 'connected-react-router';

describe('AutoRefresh reducer', () => {
    it('starts disabled with transient status', () => {
        expect(autorefresh(undefined, {}).enabled).toBe(false);
        expect(autorefresh(undefined, {}).lastRefresh).toBe(null);
    });
    it('does not bypass a pause when activated', () => {
        expect(autorefresh({ enabled: false, paused: true }, autoRefreshStart())).toEqual({ enabled: true, paused: true });
    });
    it('can stop, pause and resume', () => {
        expect(autorefresh({ enabled: true, paused: true }, autoRefreshStop())).toEqual({ enabled: false, paused: false });
        expect(autorefresh({ enabled: true }, autoRefreshPause(true)).paused).toBe(true);
        expect(autorefresh({ enabled: true, paused: true }, autoRefreshPause(false)).paused).toBe(false);
    });
    it('resets on map/dashboard loading, reset and navigation while retaining configuration', () => {
        [LOAD_MAP_CONFIG, LOAD_NEW_MAP, DASHBOARD_RESET, LOAD_DASHBOARD, LOCATION_CHANGE].forEach(type => {
            const next = autorefresh({ enabled: true, initialized: true, paused: true, lastRefresh: 123, minimumRefreshInterval: 1000 }, { type });
            expect(next).toEqual({ enabled: false, initialized: true, paused: false, lastRefresh: null, minimumRefreshInterval: 1000 });
        });
    });
    it('preserves activation, pause state and last refresh when saving a map', () => {
        const state = { enabled: true, paused: true, lastRefresh: 123, minimumRefreshInterval: 1000 };
        const next = [configureMap({ map: { layers: [] }, autoRefresh: { enabled: true } }, 14), mapSaved(14)].reduce(autorefresh, state);
        expect(next).toBe(state);
    });
    it('preserves activation and last refresh when saving a dashboard', () => {
        const state = { enabled: true, paused: false, lastRefresh: 123, minimumRefreshInterval: 1000 };
        const next = [dashboardSaved(14), dashboardLoaded({ id: 14 }, { widgets: [], autoRefresh: { enabled: true } })].reduce(autorefresh, state);
        expect(next).toBe(state);
    });
    it('keeps AutoRefresh disabled when saving without activating it', () => {
        const state = autorefresh(undefined, autoRefreshInit(1000));
        [configureMap({}, 14), dashboardLoaded({ id: 14 }, {})].forEach(action => {
            expect(autorefresh(state, action)).toBe(state);
        });
    });
    it('records a refresh without enabling automatic timers', () => {
        const initial = autorefresh(undefined, autoRefreshInit(1000));
        expect(autorefresh(initial, autoRefreshUpdated(123))).toEqual({ ...initial, lastRefresh: 123 });
    });
    it('preserves activation while the control unmounts and initializes again', () => {
        const state = autorefresh(autorefresh(undefined, autoRefreshInit(1000)), autoRefreshStart());
        const unmounted = autorefresh(state, autoRefreshDestroy());
        expect(unmounted.enabled).toBe(true);
        expect(unmounted.initialized).toBe(false);
        expect(autorefresh(unmounted, autoRefreshInit(1000))).toEqual(state);
    });
});
