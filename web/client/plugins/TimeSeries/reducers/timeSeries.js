/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
    CLEAR_TIME_SERIES,
    LOADING,
    NCWMS_PROBED,
    SELECT_LAYER,
    SET_POINT,
    TEAR_DOWN,
    TIME_SERIES_ERROR,
    TIME_SERIES_LOADED
} from '../actions/timeSeries';

export const DEFAULT_STATE = {
    loading: false,
    selectedLayerId: null,
    point: null,
    probes: {},
    result: null,
    error: null
};

export default function timeSeries(state = DEFAULT_STATE, action) {
    switch (action.type) {
    case TEAR_DOWN:
        return {
            ...DEFAULT_STATE,
            probes: state.probes
        };
    case NCWMS_PROBED:
        return {
            ...state,
            probes: {
                ...state.probes,
                [action.url]: action.supported
            }
        };
    case SELECT_LAYER:
        return {
            ...state,
            selectedLayerId: action.layerId,
            error: null
        };
    case SET_POINT:
        return {
            ...state,
            point: action.point,
            error: null
        };
    case LOADING:
        return {
            ...state,
            loading: !!action.loading
        };
    case TIME_SERIES_LOADED:
        return {
            ...state,
            loading: false,
            error: null,
            result: action.result
        };
    case TIME_SERIES_ERROR:
        return {
            ...state,
            loading: false,
            error: action.error,
            result: null
        };
    case CLEAR_TIME_SERIES:
        return {
            ...state,
            point: null,
            result: null,
            error: null
        };
    default:
        return state;
    }
}
