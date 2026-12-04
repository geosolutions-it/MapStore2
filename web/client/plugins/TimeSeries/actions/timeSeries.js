/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { SET_CONTROL_PROPERTY, toggleControl } from '../../../actions/controls';
import { CONTROL_NAME } from '../constants';

export const SETUP = 'TIME_SERIES:SETUP';
export const TEAR_DOWN = 'TIME_SERIES:TEAR_DOWN';
export const NCWMS_PROBED = 'TIME_SERIES:NCWMS_PROBED';
export const SELECT_LAYER = 'TIME_SERIES:SELECT_LAYER';
export const SET_POINT = 'TIME_SERIES:SET_POINT';
export const QUERY_TIME_SERIES = 'TIME_SERIES:QUERY';
export const TIME_SERIES_LOADED = 'TIME_SERIES:LOADED';
export const TIME_SERIES_ERROR = 'TIME_SERIES:ERROR';
export const LOADING = 'TIME_SERIES:LOADING';
export const CLEAR_TIME_SERIES = 'TIME_SERIES:CLEAR';

/**
 * Triggers initial ncWMS endpoint capability probing when the plugin mounts
 * @returns {object} The action to set up the TimeSeries plugin
 */
export const setup = () => ({ type: SETUP });

/**
 * Resets TimeSeries state and cleans up listeners and overlays on unmount
 * @returns {object} The action to tear down the TimeSeries plugin
 */
export const tearDown = () => ({ type: TEAR_DOWN });

/**
 * Toggles the TimeSeries tool active state
 * @returns {object} The action to toggle the TimeSeries control
 */
export const toggleTimeSeriesTool = () => toggleControl(CONTROL_NAME, null);

/**
 * Closes the TimeSeries dock panel
 * @returns {object} The action to disable the TimeSeries control
 */
export const closeDock = () => ({ type: SET_CONTROL_PROPERTY, control: CONTROL_NAME, property: 'enabled', value: false });

/**
 * Records the ncWMS GetTimeSeries probe result for a WMS endpoint
 * @param {string} url - The normalized base WMS endpoint URL
 * @param {boolean} supported - Whether the endpoint supports ncWMS GetTimeSeries
 * @returns {object} The action to store the probe result
 */
export const ncWmsProbed = (url, supported) => ({ type: NCWMS_PROBED, url, supported });

/**
 * Selects the target WMS layer for TimeSeries queries
 * @param {string} layerId - The layer identifier
 * @returns {object} The action to select the TimeSeries layer
 */
export const selectTimeSeriesLayer = (layerId) => ({ type: SELECT_LAYER, layerId });

/**
 * Sets the clicked map coordinate point for TimeSeries queries
 * @param {object} point - The clicked map point containing `latlng`
 * @returns {object} The action to store the clicked point
 */
export const setPoint = (point) => ({ type: SET_POINT, point });

/**
 * Triggers a GetTimeSeries query for a point
 * @param {object} [params] - The query parameters
 * @param {object} [params.point] - Optional map point override containing `latlng`
 * @returns {object} The action to query TimeSeries data
 */
export const queryTimeSeries = ({ point } = {}) => ({
    type: QUERY_TIME_SERIES,
    point
});

/**
 * Stores the parsed TimeSeries response payload
 * @param {object} result - The parsed CSV dataset and query metadata
 * @returns {object} The action to store loaded TimeSeries data
 */
export const timeSeriesLoaded = (result) => ({ type: TIME_SERIES_LOADED, result });

/**
 * Sets the TimeSeries error state
 * @param {object} error - The error descriptor with `msgId` or `message`
 * @returns {object} The action to store the TimeSeries error
 */
export const timeSeriesError = (error) => ({ type: TIME_SERIES_ERROR, error });

/**
 * Sets the TimeSeries loading state
 * @param {boolean} loading - The loading state
 * @returns {object} The action to update the loading state
 */
export const setLoading = (loading) => ({ type: LOADING, loading });

/**
 * Clears the active point, loaded result, and error state
 * @returns {object} The action to clear the TimeSeries state
 */
export const clearTimeSeries = () => ({ type: CLEAR_TIME_SERIES });
