/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import axios from '../libs/ajax';
import {
    GOOGLE_MAP_TILES_URL,
    getGoogleMapTilesAPIKey,
    getSessionOptions
} from '../utils/GoogleMapTilesUtils';

/**
 * API client for the Google Map Tiles API
 * @memberof api
 * @module api.GoogleMapTiles
 */

/**
 * Requests a new session token to the Google Map Tiles API.
 *
 * Used by the Cesium `googletile` plugin with `getSessionOptions` so 2D and 3D request
 * the same session presets and defaults (OpenLayers uses `ol/source/Google`'s built-in fetch).
 *
 * Cesium could create the session internally with `Cesium.Google2DImageryProvider.fromUrl`,
 * but its request body only supports `mapType`, `overlayLayerType`, `styles`, `language` and `region`:
 * - the `HYBRID` preset (`mapType: "satellite"` + `layerTypes: ["layerRoadmap"]`, `overlay: false`)
 *   cannot be expressed: without `overlayLayerType` only the satellite imagery is returned,
 *   with `overlayLayerType: "layerRoadmap"` Cesium forces `overlay: true` and only the transparent
 *   roads/labels are returned, without the satellite base
 * - these layer options would be silently ignored in 3D:
 *   `scale`, `highDpi`, `imageFormat`, multiple `layerTypes` (e.g. `["layerRoadmap", "layerStreetview"]`),
 *   `overlay` and `apiOptions`
 * - the request would not go through `libs/ajax`, so the axios interceptors
 *   (proxy, request configuration rules) would not be applied
 *
 * For this reason the Cesium plugin creates the session here and passes it to the
 * `Google2DImageryProvider` constructor.
 *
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
