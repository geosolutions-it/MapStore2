/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import castArray from 'lodash/castArray';
import isNil from 'lodash/isNil';
import omit from 'lodash/omit';
import { parseString } from 'xml2js';
import { stripPrefix } from 'xml2js/lib/processors';
import axios from '../../../libs/ajax';
import { getCurrentResolution } from '../../../utils/MapUtils';
import { getProjectedBBox, normalizeSRS, reproject } from '../../../utils/CoordinatesUtils';
import { getLayerUrl, isGeoServer } from '../../../utils/LayersUtils';
import { optionsToVendorParams } from '../../../utils/VendorParamsUtils';
import { addAuthenticationToSLD } from '../../../utils/SecurityUtils';
import { getFeatureInfoMaxItems } from '../../../utils/FeatureInfoRequestUtils';
import { getLowestAndHighestDates } from '../../../utils/TimeUtils';
import { getLayerStaticDimension } from '../../../selectors/dimension';
import { getDefaultUrl } from '../../../utils/URLUtils';
import {
    DEFAULT_TIME_SERIES_BBOX_SIZE,
    NCWMS_MODES
} from '../constants';

const probeCache = new Map();

/**
 * Clears cached ncWMS capability probe results (primarily for testing).
 */
export const clearProbeCache = () => {
    probeCache.clear();
};

/**
 * Extracts and normalizes the base WMS endpoint URL without query string.
 * Reuses MapStore URLUtils.getDefaultUrl to support both single URL string and multi-URL sharded arrays.
 * @param {string|string[]} url layer URL
 * @return {string} normalized base WMS URL
 */
export const normalizeBaseWmsUrl = (url) => {
    const raw = getDefaultUrl(url);
    if (!raw || typeof raw !== 'string') {
        return '';
    }
    return raw.replace(/[?].*$/g, '');
};

/**
 * Parses OGC WMS 1.1.1 ServiceExceptionReport or OWS ExceptionReport XML strings.
 * Returns null if payload is not an OGC XML exception report.
 * @param {*} data response payload
 * @return {object} parsed exception info
 */
export const parseOGCServiceException = (data) => {
    if (typeof data !== 'string' || (!data.includes('ServiceExceptionReport') && !data.includes('ExceptionReport'))) {
        return null;
    }
    let parsed;
    parseString(data, {
        tagNameProcessors: [stripPrefix],
        explicitArray: false,
        mergeAttrs: true,
        trim: true
    }, (err, result) => {
        if (!err) {
            parsed = result;
        }
    });
    const serviceEx = castArray(parsed?.ServiceExceptionReport?.ServiceException).find(Boolean);
    if (serviceEx) {
        return {
            code: serviceEx?.code,
            locator: serviceEx?.locator,
            message: typeof serviceEx === 'string'
                ? serviceEx
                : (serviceEx?._ || serviceEx?.code || 'WMS ServiceException')
        };
    }
    const owsEx = castArray(parsed?.ExceptionReport?.Exception).find(Boolean);
    if (owsEx) {
        const text = owsEx?.ExceptionText;
        return {
            code: owsEx?.exceptionCode,
            locator: owsEx?.locator,
            message: Array.isArray(text)
                ? text.join('; ')
                : (text || owsEx?.exceptionCode || 'OGC Exception')
        };
    }
    return null;
};

/**
 * Determines whether a parsed OGC ServiceException indicates the server does not
 * implement WMS ncWMS GetTimeSeries at all (as opposed to parameter/layer validation errors
 * thrown by the ncWMS GetTimeSeries handler itself).
 * @param {object} exception parsed exception
 * @return {boolean} true if server explicitly rejects GetTimeSeries as unsupported
 */
export const isNcWmsUnsupportedException = (exception) => {
    if (!exception) {
        return false;
    }
    const code = String(exception.code || '');
    const locator = String(exception.locator || '').toLowerCase();
    const message = String(exception.message || '');
    return code === 'OperationNotSupported' && (locator === 'gettimeseries' || /no such operation/i.test(message));
};

/**
 * Probes a WMS endpoint once to verify whether ncWMS GetTimeSeries is active.
 * GeoServer does not advertise GetTimeSeries in GetCapabilities, so we dispatch a minimal
 * GetTimeSeries probe request and inspect whether the server rejects the operation itself
 * (`OperationNotSupported` + `locator="GetTimeSeries"`) vs routing into the ncWMS handler.
 * Transient network/5xx errors return `null` without caching failure.
 * @param {string} url WMS endpoint URL
 * @param {object} [options] request options (`security`, `layer`)
 * @return {Promise<?boolean>} true if supported, false if unsupported, null on transient failure
 */
export const probeNcWmsSupport = (url, { security, layer } = {}) => {
    const baseUrl = normalizeBaseWmsUrl(url);
    if (!baseUrl) {
        return Promise.resolve(false);
    }
    if (probeCache.has(baseUrl)) {
        return probeCache.get(baseUrl);
    }
    const layerName = layer?.name || '';
    const params = addAuthenticationToSLD({
        service: 'WMS',
        version: '1.1.1',
        request: 'GetTimeSeries',
        layers: layerName,
        query_layers: layerName
    }, layer || { security });

    const req = axios.get(baseUrl, {
        params,
        _msAuthSourceId: (layer?.security || security)?.sourceId,
        validateStatus: (status) => status >= 200 && status < 500
    }).then((response) => {
        const exc = parseOGCServiceException(response.data);
        if (exc) {
            if (isNcWmsUnsupportedException(exc)) {
                return false;
            }
            if (exc.code === 'LayerNotDefined') {
                // layer not visible to the current user
                probeCache.delete(baseUrl);
                return null;
            }
            return true;
        }
        if (response.status >= 400) {
            probeCache.delete(baseUrl);
            return null;
        }
        const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
        if (contentType.includes('csv') || (typeof response.data === 'string' && response.data.includes('Time ('))) {
            return true;
        }
        probeCache.delete(baseUrl);
        return null;
    }).catch(() => {
        probeCache.delete(baseUrl);
        return null;
    });

    probeCache.set(baseUrl, req);
    return req;
};

/**
 * Extracts normalized time domain bounds `{ min, max, values }` from layer/dimension metadata.
 * @param {object} layer MapStore layer object
 * @param {object} [stateDimensionTime] entry from `state.dimension.data.time[layer.id]`
 * @return {object} time domain descriptor
 */
export const getLayerTimeDimension = (layer = {}, stateDimensionTime) => {
    const staticDim = getLayerStaticDimension(layer, 'time');
    const dim = stateDimensionTime || staticDim;
    if (!dim) {
        return null;
    }
    const values = Array.isArray(dim.values)
        ? dim.values
        : typeof dim.values === 'string'
            ? dim.values.split(',').map(v => v.trim()).filter(Boolean)
            : [];
    const domain = dim.domain || staticDim?.domain;
    let min;
    let max;
    if (typeof domain === 'string' && domain.trim()) {
        if (domain.includes('--')) {
            [min, max] = domain.split('--').map(s => s.trim());
        } else {
            const items = domain.split(',').map(s => s.trim()).filter(Boolean);
            if (items.length) {
                [min, max] = getLowestAndHighestDates(items);
            }
        }
    }
    if ((!min || !max) && values.length) {
        [min, max] = getLowestAndHighestDates(values);
    }
    return {
        name: dim.name || 'time',
        values,
        min,
        max
    };
};

/**
 * Returns whether a layer is eligible and enabled for ncWMS GetTimeSeries querying.
 * @param {object} layer MapStore layer
 * @param {object} [probes] map of `{ [normalizedBaseUrl]: boolean }`
 * @param {object} [stateDimensionTime] optional dynamic dimension metadata for layer
 * @return {boolean} true if layer can be queried with GetTimeSeries
 */
export const isLayerTimeSeriesSupported = (layer = {}, probes = {}, stateDimensionTime) => {
    if (layer?.type !== 'wms') {
        return false;
    }
    const mode = layer?.ncwms?.mode || NCWMS_MODES.AUTO;
    if (mode === NCWMS_MODES.DISABLED) {
        return false;
    }
    if (mode === NCWMS_MODES.ENABLED) {
        return true;
    }
    const hasTime = !!getLayerTimeDimension(layer, stateDimensionTime);
    if (!hasTime) {
        return false;
    }
    const baseUrl = normalizeBaseWmsUrl(getLayerUrl(layer));
    return probes[baseUrl] === true;
};

/**
 * Returns true when a layer should trigger an ncWMS endpoint probe if not yet probed.
 * @param {object} layer MapStore layer
 * @param {object} [probes] cached probe results map
 * @param {object} [stateDimensionTime] optional dynamic dimension metadata for layer
 * @return {boolean} true when probe should run
 */
export const needsNcWmsProbe = (layer = {}, probes = {}, stateDimensionTime) => {
    if (layer?.type !== 'wms') {
        return false;
    }
    const mode = layer?.ncwms?.mode || NCWMS_MODES.AUTO;
    if (mode === NCWMS_MODES.DISABLED) {
        return false;
    }
    const baseUrl = normalizeBaseWmsUrl(getLayerUrl(layer));
    if (!baseUrl || probes[baseUrl] !== undefined) {
        return false;
    }
    return mode === NCWMS_MODES.ENABLED || !!getLayerTimeDimension(layer, stateDimensionTime);
};

/**
 * Resolves the effective WMS `TIME` parameter and active cursor marker from Timeline state
 * and the layer's time domain.
 *
 * When Timeline is in single-instant mode (no `offsetTime`), sending a single timestamp to
 * GetTimeSeries would return only 1 dot (or 0 rows in gaps). We therefore query the full
 * layer domain while exposing `cursorTime` so the Plotly chart highlights the active
 * Timeline instant. When Timeline range (`offsetTime`) is enabled, we query `${start}/${end}`
 * and reactively update as Timeline changes.
 *
 * @param {object} params resolution parameters
 * @return {object} resolved time range parameter
 */
export const resolveTimeRange = ({
    currentTime,
    offsetTime,
    layerDomain
} = {}) => {
    if (currentTime && offsetTime) {
        const t1 = Date.parse(currentTime);
        const t2 = Date.parse(offsetTime);
        const [start, end] = !Number.isNaN(t1) && !Number.isNaN(t2) && t1 > t2
            ? [offsetTime, currentTime]
            : [currentTime, offsetTime];
        return {
            timeParam: start === end ? start : `${start}/${end}`,
            start,
            end,
            cursorTime: currentTime,
            isTimelineRange: true
        };
    }

    const domainStart = layerDomain?.min || null;
    const domainEnd = layerDomain?.max || null;
    const fallbackParam = domainStart && domainEnd
        ? (domainStart === domainEnd ? domainStart : `${domainStart}/${domainEnd}`)
        : (domainStart || domainEnd || currentTime || null);

    return {
        timeParam: fallbackParam,
        start: domainStart || currentTime || null,
        end: domainEnd || domainStart || currentTime || null,
        cursorTime: currentTime || null,
        isTimelineRange: false
    };
};

/**
 * Builds a WMS 1.1.1 GetTimeSeries request object and URL centered on the clicked map point.
 * @param {object} layer MapStore WMS layer
 * @param {object} options request options (`map`, `point`, `time`, `infoFormat`, `sizeBBox`, `styles`, `defaultParams`)
 * @return {object} prepared request and URL
 */
export const buildGetTimeSeriesRequest = (layer, {
    map = {},
    point,
    time,
    infoFormat = 'text/csv',
    sizeBBox,
    styles,
    defaultParams
} = {}) => {
    const heightBBox = sizeBBox?.height || DEFAULT_TIME_SERIES_BBOX_SIZE;
    const widthBBox = sizeBBox?.width || DEFAULT_TIME_SERIES_BBOX_SIZE;
    const size = [heightBBox, widthBBox];
    const resolution = isNil(map.resolution)
        ? getCurrentResolution(Math.ceil(map.zoom || 0), 0, 21, 96)
        : map.resolution;
    const wrongLng = point?.latlng?.lng ?? 0;
    const lngCorrected = wrongLng - 360 * Math.floor(wrongLng / 360 + 0.5);
    const center = { x: lngCorrected, y: point?.latlng?.lat ?? 0 };
    const targetProjection = map.projection || 'EPSG:4326';
    const centerProjected = reproject(center, 'EPSG:4326', targetProjection);
    const bounds = getProjectedBBox(centerProjected, resolution, 0, size, null);

    const vendorParams = optionsToVendorParams({
        layerFilter: layer.layerFilter,
        filterObj: layer.filterObj,
        params: { ...layer.baseParams, ...layer.params, ...defaultParams }
    }) || {};
    // Ensure GetTimeSeries TIME / STYLES are controlled explicitly by the time-series request
    const cleanedVendorParams = omit(vendorParams, ['time', 'TIME', 'styles', 'STYLES']);

    const effectiveStyle = styles !== undefined
        ? styles
        : (layer?.ncwms?.styles ?? (isGeoServer(layer) ? 'raster' : (layer.style || '')));

    const request = addAuthenticationToSLD({
        ...cleanedVendorParams,
        service: 'WMS',
        version: '1.1.1',
        request: 'GetTimeSeries',
        layers: layer.name,
        query_layers: layer.name,
        styles: effectiveStyle,
        format: 'image/png',
        info_format: infoFormat,
        ...(time ? { time } : {}),
        x: Math.floor(widthBBox / 2),
        y: Math.floor(heightBBox / 2),
        width: widthBBox,
        height: heightBBox,
        srs: normalizeSRS(targetProjection) || 'EPSG:4326',
        bbox: `${bounds.minx},${bounds.miny},${bounds.maxx},${bounds.maxy}`,
        ...(layer.featureInfo?.maxItems ? { feature_count: getFeatureInfoMaxItems(layer.featureInfo) } : {})
    }, layer);

    return {
        request,
        url: normalizeBaseWmsUrl(getLayerUrl(layer))
    };
};

/**
 * Parses a GeoServer ncWMS GetTimeSeries `text/csv` payload.
 * Preserves comment metadata lines, extracts the value column
 * label and optional unit, and sorts observations chronologically.
 * @param {string} csvText raw CSV string returned by GetTimeSeries
 * @return {object} Result containing parsed CSV data with time series rows and metadata
 */
export const parseTimeSeriesCSV = (csvText) => {
    if (typeof csvText !== 'string' || !csvText.trim()) {
        throw new Error('Empty GetTimeSeries response');
    }
    const lines = csvText.split(/\r?\n/).filter(l => l.trim().length > 0);
    const comments = {};
    let headerLine = null;
    const dataLines = [];

    lines.forEach((line) => {
        if (line.startsWith('#')) {
            const sep = line.indexOf(':');
            if (sep > 1) {
                const key = line.slice(1, sep).trim();
                const val = line.slice(sep + 1).trim();
                comments[key] = val;
            }
        } else if (!headerLine) {
            headerLine = line;
        } else {
            dataLines.push(line);
        }
    });

    if (!headerLine || !headerLine.includes(',')) {
        throw new Error('Invalid GetTimeSeries CSV header');
    }

    const commaIdx = headerLine.indexOf(',');
    const xLabel = headerLine.slice(0, commaIdx).trim() || 'Time (UTC)';
    const yRaw = headerLine.slice(commaIdx + 1).trim();
    const yLabel = yRaw.replace(/^"|"$/g, '') || 'Value';
    const unitMatch = yLabel.match(/\(([^)]+)\)\s*$/);
    const unit = unitMatch ? unitMatch[1].trim() : '';
    const seriesName = unit ? yLabel.replace(/\s*\([^)]+\)\s*$/, '').trim() : yLabel;

    const rows = dataLines.map((line) => {
        const idx = line.indexOf(',');
        if (idx === -1) {
            return null;
        }
        const time = line.slice(0, idx).trim();
        const rawVal = line.slice(idx + 1).trim();
        if (!time) {
            return null;
        }
        if (rawVal === '') {
            return { time, value: null };
        }
        const num = Number(rawVal);
        return { time, value: Number.isNaN(num) ? null : num };
    })
        .filter(Boolean)
        .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

    return {
        comments,
        xLabel,
        yLabel,
        seriesName,
        unit,
        rows,
        rawCsv: csvText
    };
};

/**
 * Generates a clean export filename for a layer's time series dataset or chart image.
 * @param {object} layer MapStore layer
 * @param {string} [ext='csv'] file extension
 * @return {string} safe filename
 */
export const getTimeSeriesFilename = (layer = {}, ext = 'csv') => {
    const base = String(layer.name || layer.id || 'timeseries').replace(/[^a-zA-Z0-9_-]+/g, '_');
    return `${base}_timeseries.${ext}`;
};

/**
 * Formats a coordinate value to 5 decimal places or returns '-' if invalid.
 * @param {*} val coordinate value
 * @return {string} formatted coordinate string
 */
export const formatCoord = (val) => (typeof val === 'number' && !Number.isNaN(val) ? val.toFixed(5) : '-');

/**
 * Creates a vertical dashed cursor line shape for Plotly chart at the given X coordinate.
 * @param {string|number} x X coordinate (time)
 * @return {object} Plotly shape configuration
 */
export const createCursorLine = (x) => ({
    type: 'line',
    xref: 'x',
    yref: 'paper',
    x0: x,
    x1: x,
    y0: 0,
    y1: 1,
    line: {
        color: '#ff5722',
        width: 2,
        dash: 'dash'
    }
});

