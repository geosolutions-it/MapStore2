/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import isEqual from 'lodash/isEqual';
import isNil from 'lodash/isNil';
import omitBy from 'lodash/omitBy';

import axios from '../libs/ajax';
import { getConfigProp } from './ConfigUtils';

/**
 * Utilities shared by the `googletile` layer plugins (Google Map Tiles API)
 * @memberof utils
 * @module utils.GoogleMapTilesUtils
 */

export const GOOGLE_MAP_TILES_URL = 'https://tile.googleapis.com/';

export const DEFAULT_LANGUAGE = 'en-US';
export const DEFAULT_REGION = 'US';

/**
 * Session options for each `name` preset, same names used by the removed `google` layer type.
 * The `terrain` map type requires the `layerRoadmap` layer type.
 */
export const GOOGLE_MAP_TILES_PRESETS = {
    ROADMAP: { mapType: 'roadmap' },
    SATELLITE: { mapType: 'satellite' },
    HYBRID: { mapType: 'satellite', layerTypes: ['layerRoadmap'] },
    TERRAIN: { mapType: 'terrain', layerTypes: ['layerRoadmap'] }
};

const SESSION_OPTIONS = ['mapType', 'language', 'region', 'layerTypes', 'overlay', 'styles', 'scale', 'highDpi', 'imageFormat', 'apiOptions'];

/**
 * Returns the API key for the Google Map Tiles API from `localConfig.json`.
 * The key is never read from the layer options, to avoid to save it in the map configuration.
 * Order of priority: `apiKeys.googleMapTilesAPIKey`, `apiKeys.googleAPIKey`.
 * @return {string|undefined} the API key
 */
export const getGoogleMapTilesAPIKey = () => {
    const apiKeys = getConfigProp('apiKeys') || {};
    return apiKeys.googleMapTilesAPIKey || apiKeys.googleAPIKey || undefined;
};

/**
 * Builds the options of the session token request from the layer options.
 * The `name` preset (ROADMAP, SATELLITE, HYBRID, TERRAIN) is applied first, then the explicit options override it.
 * @param {object} options layer options
 * @return {object} session options (`mapType`, `language`, `region` and the optional ones that are defined)
 */
export const getSessionOptions = (options = {}) => {
    const preset = GOOGLE_MAP_TILES_PRESETS[(options.name || '').toUpperCase()] || GOOGLE_MAP_TILES_PRESETS.ROADMAP;
    const explicit = SESSION_OPTIONS.reduce((acc, key) => isNil(options[key]) ? acc : { ...acc, [key]: options[key] }, {});
    return omitBy({
        language: DEFAULT_LANGUAGE,
        region: DEFAULT_REGION,
        ...preset,
        ...explicit
    }, isNil);
};

/**
 * Checks if the session options changed between two versions of the layer options, so a new session token is needed
 * @param {object} newOptions new layer options
 * @param {object} oldOptions old layer options
 * @return {boolean} true if a new session is needed
 */
export const isSessionChanged = (newOptions, oldOptions) => !isEqual(getSessionOptions(newOptions), getSessionOptions(oldOptions));

/**
 * Requests a new session token to the Google Map Tiles API
 * @param {object} options layer options
 * @param {string} [key] API key, by default from `getGoogleMapTilesAPIKey`
 * @return {Promise<object>} the session response (`session`, `expiry`, `tileWidth`, `tileHeight`, `imageFormat`).
 * On failure it rejects with an `Error` containing the message returned by Google, when available.
 */
export const createSession = (options, key = getGoogleMapTilesAPIKey()) => {
    if (!key) {
        return Promise.reject(new Error('Missing API key for the Google Map Tiles API'));
    }
    return axios.post(`${GOOGLE_MAP_TILES_URL}v1/createSession`, getSessionOptions(options), {
        params: { key }
    })
        .then(({ data }) => data)
        // libs/ajax rejects with the response object (status, data) when available
        .catch((e) => Promise.reject(new Error(e?.data?.error?.message || e?.message || 'Error fetching the Google Map Tiles session token')));
};
