/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as Cesium from 'cesium';
import tinycolor from 'tinycolor2';

import Layers from '../../../../utils/cesium/Layers';
import { createSession, GOOGLE_TILE_LAYER_TYPE } from '../../../../api/GoogleMapTiles';
import {
    getGoogleMapTilesAPIKey,
    isGoogleKeyRefreshed,
    isSessionChanged
} from '../../../../utils/GoogleMapTilesUtils';
import googleOnWhiteLogo from '../img/google_on_white_hdpi.png';
import googleOnNonWhiteLogo from '../img/google_on_non_white_hdpi.png';

/**
 * Background layer based on the Google Map Tiles API (`Cesium.Google2DImageryProvider`).
 * The session is created with `createSession` instead of `Google2DImageryProvider.fromUrl`,
 * because `fromUrl` does not support a base map with layer types (e.g. satellite with roadmap labels),
 * see `createSession` in `api/GoogleMapTiles` for details.
 * The copyright of each level is requested by the provider itself (`getViewportCredits`).
 * The provider (and so the session) is created only when the layer is visible, to avoid requests for hidden backgrounds.
 * Limits: the session token is not renewed (it lasts about two weeks).
 */

/**
 * Google requires its logo, displayed as credit on the screen.
 * As for the Google Photorealistic 3D Tiles, the logo version depends on the page background color.
 * @return {Cesium.Credit} the credit with the Google logo
 */
export const getGoogleCredit = () => {
    const bodyStyle = window?.getComputedStyle ? window.getComputedStyle(document.body, null) : null;
    const bodyBackgroundColor = bodyStyle?.getPropertyValue ? bodyStyle.getPropertyValue('background-color') : '#ffffff';
    const src = tinycolor(bodyBackgroundColor).isDark()
        ? googleOnNonWhiteLogo
        : googleOnWhiteLogo;
    return new Cesium.Credit(`<img src="${src}" alt="Google" title="Google" style="padding:0 0.5rem"/>`, true);
};

/**
 * Creates the imagery provider.
 * The options used to create it are saved in `googleOptions` (on the promise and on the provider),
 * so `update` can check if a provider created before is still valid when the layer becomes visible again.
 * @param {object} options layer options
 * @param {string} key API key
 * @return {Promise<Cesium.Google2DImageryProvider>} the provider
 */
const createProvider = (options, key) => {
    const promise = createSession(options, key)
        .then(({ session, tileWidth, tileHeight }) => {
            const provider = new Cesium.Google2DImageryProvider({
                key,
                session,
                tileWidth,
                tileHeight,
                credit: getGoogleCredit()
            });
            provider.googleOptions = options;
            return provider;
        })
        .catch((e) => {
            console.error('Google Map Tiles layer error:', e); // eslint-disable-line no-console
            throw e;
        });
    promise.googleOptions = options;
    return promise;
};

export const createLayer = (options) => {
    const key = options?.visibility ? getGoogleMapTilesAPIKey() : undefined;
    if (options?.visibility && !key) {
        console.warn('Google Map Tiles layer: missing API key, waiting for a request configuration rule for https://tile.googleapis.com/ (params.key) or apiKeys.googleMapTilesAPIKey in localConfig.json'); // eslint-disable-line no-console
    }
    return key ? createProvider(options, key) : undefined;
};

/**
 * Creates an empty provider, used to replace the Google provider when the API key is no longer available
 * @param {object} options layer options
 * @return {Cesium.UrlTemplateImageryProvider} the empty provider
 */
const createEmptyProvider = (options) => {
    const provider = new Cesium.UrlTemplateImageryProvider({
        // 1x1 transparent png: the empty provider does not request anything over the network
        url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
    });
    provider.googleOptions = options;
    provider.googleMissingKey = true;
    return provider;
};

Layers.registerType(GOOGLE_TILE_LAYER_TYPE, {
    create: createLayer,
    update: (layer, newOptions, oldOptions = {}) => {
        if (!newOptions?.visibility) {
            return null;
        }
        if (!layer) {
            return !oldOptions.visibility || isGoogleKeyRefreshed(newOptions, oldOptions)
                ? createLayer(newOptions) || null
                : null;
        }
        const created = layer.googleOptions || oldOptions;
        if (!isGoogleKeyRefreshed(newOptions, created) && !isSessionChanged(newOptions, created)) {
            return null;
        }
        const newLayer = createLayer(newOptions);
        if (newLayer) {
            return newLayer;
        }
        // the API key is no longer available: the Google provider is replaced by an empty one
        if (layer.googleMissingKey) {
            layer.googleOptions = newOptions;
            return null;
        }
        return createEmptyProvider(newOptions);
    }
});
