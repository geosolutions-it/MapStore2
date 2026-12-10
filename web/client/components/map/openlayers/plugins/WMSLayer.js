/*
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import Layers from '../../../../utils/openlayers/Layers';
import isNil from 'lodash/isNil';
import isEqual from 'lodash/isEqual';
import union from 'lodash/union';
import isArray from 'lodash/isArray';
import axios from '../../../../libs/ajax';
import CoordinatesUtils from '../../../../utils/CoordinatesUtils';
import { getProjection } from '../../../../utils/ProjectionUtils';
import { getConfigProp } from '../../../../utils/ConfigUtils';

import {optionsToVendorParams} from '../../../../utils/VendorParamsUtils';
import {addAuthenticationToSLD, addAuthenticationParameter, getAuthenticationHeaders} from '../../../../utils/SecurityUtils';

import ImageLayer from 'ol/layer/Image';
import ImageState from 'ol/ImageState';
import ImageWMS from 'ol/source/ImageWMS';
import {get} from 'ol/proj';
import TileLayer from 'ol/layer/Tile';
import TileWMS from 'ol/source/TileWMS';

import VectorTileSource from 'ol/source/VectorTile';
import VectorTileLayer from 'ol/layer/VectorTile';

import { isVectorFormat } from '../../../../utils/VectorTileUtils';
import { OL_VECTOR_FORMATS, applyStyle } from '../../../../utils/openlayers/VectorTileUtils';

import { proxySource, getWMSURLs, wmsToOpenlayersOptions, toOLAttributions, generateTileGrid } from '../../../../utils/openlayers/WMSUtils';

const failTiles = new Set(); // registry of fail tile urls to prevent reloading loops
const loadingErrorRefreshState = new Map(); // layer id -> { attempts, windowStart }
const MAX_LOADING_ERROR_REFRESH_ATTEMPTS = 3; // caps refresh() retries within the cooldown window
const LOADING_ERROR_REFRESH_COOLDOWN_MS = 30000; // window resets only after this much quiet time, NOT on every transient recovery (error/success can oscillate every render during a real loop, which would otherwise reset the counter before it ever caps)

/**
 * Flags a tile/image as failed, so the source emits tileloaderror/imageloaderror
 * and stops re-requesting it.
 * Tiled layers get an `ol/ImageTile` (has `setState`), single tile layers get an
 * `ol/Image`, that exposes no setter and needs the state change to be notified manually.
 * @param {object} image the `ol/ImageTile` or `ol/Image` passed to the load function
 */
const setErrorState = (image) => {
    if (image.setState) {
        image.setState(ImageState.ERROR);
        return;
    }
    image.state = ImageState.ERROR;
    image.changed();
};

const loadFunction = (options, auth) => function(image, src) {
    // read at request time, the headers change when the security token is refreshed
    const headers = auth.headers;

    if (failTiles.has(src)) {  // avoids custom reload in cases of tiles that have already returned exceptions
        setErrorState(image);
        return;
    }

    // fixes #3916, see https://gis.stackexchange.com/questions/175057/openlayers-3-wms-styling-using-sld-body-and-post-request
    let img = image.getImage();
    let newSrc = proxySource(options.forceProxy, src);

    const isPost = typeof window.btoa === 'function' && src.length >= (options.maxLengthUrl || getConfigProp('miscSettings')?.maxURLLength || Infinity);

    if (!isPost && !headers) {
        img.addEventListener('error', () => {
            failTiles.add(src);
        }, { once: true });
        img.src = newSrc;
        return;
    }

    let requestPromise;
    if (isPost) {
        // GET ALL THE PARAMETERS OUT OF THE SOURCE URL
        let [url, ...dataEntries] = src.split("&");
        url = proxySource(options.forceProxy, url);

        // SET THE PROPER HEADERS AND FINALLY SEND THE PARAMETERS
        requestPromise = axios.post(url, "&" + dataEntries.join("&"), {
            headers: {
                "Content-type": "application/x-www-form-urlencoded;charset=utf-8",
                ...headers
            },
            responseType: 'blob'
        });
    } else {
        // case of custom headers is setted in localConfig, example requestsConfigurationRules
        requestPromise = axios.get(newSrc, { headers, responseType: 'blob' });
    }

    requestPromise
        .then(response => {
            const type = response?.headers?.['content-type'] || response?.data?.type || '';

            if (response?.status !== 200 || !type.startsWith('image/')) {
                if (typeof response?.data?.text === 'function') {
                    return response.data.text().then(text => {
                        throw new Error(text || response?.statusText);
                    });
                }
                throw new Error(typeof response?.data === 'string' ? response.data : response?.statusText);
            }

            if (img._msBlobUrl) {
                URL.revokeObjectURL(img._msBlobUrl);
            }
            // revoke blob URL once loaded or errored to prevent memory leaks
            const blobUrl = URL.createObjectURL(response.data);
            img._msBlobUrl = blobUrl;
            const revoke = () => {
                img.removeEventListener('load', revoke);
                img.removeEventListener('error', revoke);
                if (img._msBlobUrl === blobUrl) {
                    img._msBlobUrl = undefined;
                }
                URL.revokeObjectURL(blobUrl);
            };
            img.addEventListener('load', revoke);
            img.addEventListener('error', revoke);
            img.src = blobUrl;
            return null;
        })
        .catch(error => {
            setErrorState(image); // set error state for tile and removed from the queue to prevent reloading loops
            failTiles.add(src);   // indexing fail url tile to prevent reloading loops
            console.error(error); // show ogc exception in console for debugging
        });
};

const createLayer = (options, map, mapId) => {
    // the useForElevation in wms types will be deprecated
    // as support for existing configuration
    // we can use this fallback
    if (options.useForElevation) {
        return Layers.createLayer('elevation', {
            ...options,
            provider: 'wms'
        }, map, mapId);
    }
    const urls = getWMSURLs(isArray(options.url) ? options.url : [options.url]);
    let queryParameters = wmsToOpenlayersOptions(options) || {};
    queryParameters = addAuthenticationParameter(urls, queryParameters, options.securityToken, options.security?.sourceId);
    const auth = { headers: getAuthenticationHeaders(urls, options.securityToken, options.security) };
    const vectorFormat = isVectorFormat(options.format);
    if (options.singleTile && !vectorFormat) {
        const imageLayer = new ImageLayer({
            msId: options.id,
            opacity: options.opacity !== undefined ? options.opacity : 1,
            visible: options.visibility !== false,
            zIndex: options.zIndex,
            minResolution: options.minResolution,
            maxResolution: options.maxResolution,
            source: new ImageWMS({
                url: urls[0],
                crossOrigin: options.crossOrigin,
                attributions: toOLAttributions(options.credits),
                params: queryParameters,
                ratio: options.ratio || 1,
                imageLoadFunction: loadFunction(options, auth)
            })
        });
        imageLayer.set('auth', auth);
        return imageLayer;
    }
    const sourceOptions = {
        attributions: toOLAttributions(options.credits),
        urls: urls,
        crossOrigin: options.crossOrigin,
        params: queryParameters,
        tileGrid: generateTileGrid(options, map),
        tileLoadFunction: loadFunction(options, auth),
        transition: options.transition ?? 0
    };

    const wmsSource = new TileWMS({ ...sourceOptions });
    const layerConfig = {
        msId: options.id,
        opacity: options.opacity !== undefined ? options.opacity : 1,
        visible: options.visibility !== false,
        zIndex: options.zIndex,
        minResolution: options.minResolution,
        maxResolution: options.maxResolution,
        preload: options.preload ?? 0
    };
    let layer;
    if (vectorFormat) {
        layer = new VectorTileLayer({
            ...layerConfig,
            source: new VectorTileSource({
                ...sourceOptions,
                format: new OL_VECTOR_FORMATS[options.format]({
                    layerName: '_layer_'
                }),
                tileUrlFunction: (tileCoord, pixelRatio, projection) => wmsSource.tileUrlFunction(tileCoord, pixelRatio, projection)
            })
        });
    } else {

        layer = new TileLayer({
            ...layerConfig,
            source: wmsSource
        });
    }
    layer.set('map', map);
    layer.set('auth', auth);
    if (vectorFormat) {
        layer.set('wmsSource', wmsSource);
        if (options.vectorStyle) {
            applyStyle(options.vectorStyle, layer, map);
        }
    }
    return layer;
};

/**
 * A new security token needs a new layer only when it ends up in the request parameters (e.g. authkey).
 * When it is sent through headers the layer is kept, the load function reads the headers for each request.
 */
const securityTokenNeedsNewLayer = (oldOptions, newOptions) => {
    if (oldOptions.securityToken === newOptions.securityToken) {
        return false;
    }
    if (!oldOptions.securityToken || !newOptions.securityToken || newOptions.useForElevation) {
        return true;
    }
    const urls = getWMSURLs(isArray(newOptions.url) ? newOptions.url : [newOptions.url]);
    const sourceId = newOptions.security?.sourceId;
    return !isEqual(
        addAuthenticationParameter(urls, {}, oldOptions.securityToken, sourceId),
        addAuthenticationParameter(urls, {}, newOptions.securityToken, sourceId)
    );
};

const mustCreateNewLayer = (oldOptions, newOptions) => {
    return (oldOptions.singleTile !== newOptions.singleTile
        || !isEqual(oldOptions.url, newOptions.url)
        || oldOptions.cropToProjectionExtent !== newOptions.cropToProjectionExtent
        || securityTokenNeedsNewLayer(oldOptions, newOptions)
        || oldOptions.ratio !== newOptions.ratio
        // no way to remove attribution when credits are removed, so have re-create the layer is needed. Seems to be solved in OL v5.3.0, due to the ol commit 9b8232f65b391d5d381d7a99a7cd070fc36696e9 (https://github.com/openlayers/openlayers/pull/7329)
        || oldOptions.credits !== newOptions.credits && !newOptions.credits
        || isVectorFormat(oldOptions.format) !== isVectorFormat(newOptions.format)
        || isVectorFormat(oldOptions.format) && isVectorFormat(newOptions.format) && oldOptions.format !== newOptions.format
        || oldOptions.localizedLayerStyles !== newOptions.localizedLayerStyles
        || oldOptions.tileSize !== newOptions.tileSize
        || oldOptions.forceProxy !== newOptions.forceProxy
        || oldOptions.tileGridStrategy !== newOptions.tileGridStrategy
        || !isEqual(oldOptions.tileGrids, newOptions.tileGrids)
        || !isEqual(oldOptions.security, newOptions.security)
        || !isEqual(oldOptions.requestRuleRefreshHash, newOptions.requestRuleRefreshHash)
    );
};

Layers.registerType('wms', {
    create: createLayer,
    update: (layer, newOptions, oldOptions, map) => {
        const newIsVector = isVectorFormat(newOptions.format);

        if (mustCreateNewLayer(oldOptions, newOptions)) {
            // TODO: do we need to clean anything before re-creating stuff from scratch?
            return createLayer(newOptions, map);
        }
        if (oldOptions.securityToken !== newOptions.securityToken && layer.get('auth')) {
            const urls = getWMSURLs(isArray(newOptions.url) ? newOptions.url : [newOptions.url]);
            layer.get('auth').headers = getAuthenticationHeaders(urls, newOptions.securityToken, newOptions.security);
        }
        let needsRefresh = false;
        if (newIsVector && newOptions.vectorStyle && !isEqual(newOptions.vectorStyle, oldOptions.vectorStyle || {})) {
            applyStyle(newOptions.vectorStyle, layer, map);
            needsRefresh = true;
        }

        const wmsSource = layer.get('wmsSource') || layer.getSource();
        const vectorSource = newIsVector ? layer.getSource() : null;

        if (oldOptions.srs !== newOptions.srs) {
            const normalizedSrs = CoordinatesUtils.normalizeSRS(newOptions.srs, newOptions.allowedSRS);
            const extent = get(normalizedSrs).getExtent() || getProjection(normalizedSrs).extent;
            if (newOptions.singleTile && !newIsVector) {
                layer.setExtent(extent);
            } else {
                const tileGrid = generateTileGrid(newOptions, map);
                wmsSource.tileGrid = tileGrid;
                if (vectorSource) {
                    vectorSource.tileGrid = tileGrid;
                }
            }
            needsRefresh = true;
        }

        if (oldOptions.credits !== newOptions.credits && newOptions.credits) {
            wmsSource.setAttributions(toOLAttributions(newOptions.credits));
            needsRefresh = true;
        }

        let changed = false;
        let oldParams;
        let newParams;
        if (oldOptions && wmsSource && wmsSource.updateParams) {
            if (oldOptions.params && newOptions.params) {
                changed = union(
                    Object.keys(oldOptions.params),
                    Object.keys(newOptions.params)
                ).reduce((found, param) => {
                    if (newOptions.params[param] !== oldOptions.params[param]) {
                        return true;
                    }
                    return found;
                }, false);
            } else if ((!oldOptions.params && newOptions.params) || (oldOptions.params && !newOptions.params)) {
                changed = true;
            }
            oldParams = wmsToOpenlayersOptions(oldOptions);
            newParams = wmsToOpenlayersOptions(newOptions);
            changed = changed || ["LAYERS", "STYLES", "FORMAT", "TRANSPARENT", "TILED", "VERSION", "_v_", "CQL_FILTER", "SLD", "VIEWPARAMS", "SRS", "CRS"].reduce((found, param) => {
                if (oldParams[param] !== newParams[param]) {
                    return true;
                }
                return found;
            }, false);

            needsRefresh = needsRefresh || changed;
        }
        // refresh/update wms layer if there is error in loading tiles like: incorrect time dimension date filter, ..etc
        if (oldOptions.loadingError !== "Error" && newOptions.loadingError === "Error") {
            const now = Date.now();
            const prev = loadingErrorRefreshState.get(newOptions.id);
            // only start a new cooldown window if the previous one has fully expired;
            // do NOT reset on every transient recovery, or a fast error/success oscillation
            // (a real reload loop) would clear the counter before it ever caps
            const windowExpired = !prev || (now - prev.windowStart) > LOADING_ERROR_REFRESH_COOLDOWN_MS;
            const attempts = windowExpired ? 1 : prev.attempts + 1;
            loadingErrorRefreshState.set(newOptions.id, { attempts, windowStart: windowExpired ? now : prev.windowStart });
            if (attempts <= MAX_LOADING_ERROR_REFRESH_ATTEMPTS) {
                // Clear tile cache before refresh to avoid showing old broken tiles
                wmsSource?.tileCache?.pruneExceptNewestZ?.();
                wmsSource?.refresh();
            }
        }
        if (oldOptions.minResolution !== newOptions.minResolution) {
            layer.setMinResolution(newOptions.minResolution === undefined ? 0 : newOptions.minResolution);
        }
        if (oldOptions.maxResolution !== newOptions.maxResolution) {
            layer.setMaxResolution(newOptions.maxResolution === undefined ? Infinity : newOptions.maxResolution);
        }
        if (needsRefresh) {
            // forces tile cache drop
            // this prevents old cached tiles at lower zoom levels to be
            // rendered during new params load
            wmsSource?.tileCache?.pruneExceptNewestZ?.();
            if (vectorSource) {
                vectorSource.clear();
                vectorSource.refresh();
            }

            if (changed) {
                const params = Object.assign(newParams, addAuthenticationToSLD(optionsToVendorParams(newOptions) || {}, newOptions));

                wmsSource.updateParams(Object.assign(params, Object.keys(oldParams || {}).reduce((previous, key) => {
                    return !isNil(params[key]) ? previous : Object.assign(previous, {
                        [key]: undefined
                    });
                }, {})));
            }
        }
        return null;
    }
});
