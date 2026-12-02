/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
    AUTOREFRESH_START,
    AUTOREFRESH_STOP,
    AUTOREFRESH_PAUSE,
    AUTOREFRESH_INIT,
    AUTOREFRESH_DESTROY,
    AUTOREFRESH_UPDATED
} from "../actions/autorefresh";
import { LOAD_MAP_CONFIG, LOAD_NEW_MAP, MAP_CONFIG_LOADED } from '../../../actions/config';
import { DASHBOARD_RESET, LOAD_DASHBOARD, DASHBOARD_LOADED } from '../../../actions/dashboard';
import { LOCATION_CHANGE } from 'connected-react-router';
import { AUTOREFRESH_MINIMUM_REFRESH_INTERVAL } from '../constants';

const defaultState = {
    // This is resource activation choice which is changed by START/STOP and saved as autoRefresh.enabled.
    enabled: false,
    // This is runtime control lifecycle set by INIT/DESTROY when the displayed control mounts/unmounts; never saved.
    initialized: false,
    paused: false,
    lastRefresh: null,
    minimumRefreshInterval: AUTOREFRESH_MINIMUM_REFRESH_INTERVAL
};

/**
 * Store activation, transient pause state, last dispatched refresh time and the configured minimum interval.
 * Requesting a resource load or navigating resets runtime state while preserving the minimum interval.
 * Resource configuration restores activation; reapplying it after saving preserves runtime status.
 * Activation is saved as autoRefresh.enabled, and dataset intervals are persisted on layers.
 * Automatic scheduling requires both enabled and initialized, plus eligible layers and no pause.
 * An enabled resource can temporarily be uninitialized while its control remounts after saving:
 * timers stop during that gap and resume on INIT without changing the saved activation choice.
 * @function autorefresh
 * @param {object} [state] Current refresh state; defaults to disabled, unpaused and never refreshed.
 * @param {object} action Redux action.
 * @returns {object} Updated refresh state.
 * @memberof reducers
 * @name autorefresh
 */
const autorefresh = (state = {...defaultState}, action) => {

    switch (action.type) {
    case MAP_CONFIG_LOADED:
    case DASHBOARD_LOADED: {
        const config = action.type === MAP_CONFIG_LOADED ? action.config : action.data;
        // Nested map editors and older save flows can reapply configuration without this setting.
        // Actual resource load requests reset activation before applying their saved configuration.
        if (!config?.autoRefresh) return state;
        const enabled = config.autoRefresh.enabled === true;
        return enabled === state.enabled ? state : { ...state, enabled };
    }
    case LOAD_MAP_CONFIG:
    case LOAD_NEW_MAP:
    case DASHBOARD_RESET:
    case LOAD_DASHBOARD:
    case LOCATION_CHANGE:
        return { ...defaultState, initialized: state.initialized, minimumRefreshInterval: state.minimumRefreshInterval };
    case AUTOREFRESH_INIT:
        return { ...state, initialized: true, minimumRefreshInterval: action.minimumRefreshInterval };
    case AUTOREFRESH_DESTROY:
        return { ...state, initialized: false };
    case AUTOREFRESH_UPDATED:
        return { ...state, lastRefresh: action.time };
    case AUTOREFRESH_START:
        return {
            ...state,
            enabled: true
        };
    case AUTOREFRESH_STOP:
        return {
            ...state,
            enabled: false,
            paused: false
        };
    case AUTOREFRESH_PAUSE:
        return {
            ...state,
            paused: action.paused
        };
    default:
        return state;
    }
};

export default autorefresh;
