/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import Rx from 'rxjs';
import uniqBy from 'lodash/uniqBy';
import defaultIcon from '../../../components/map/openlayers/img/marker-icon.png';
import axios from '../../../libs/ajax';
import {
    removeAdditionalLayer,
    updateAdditionalLayer
} from '../../../actions/additionallayers';
import { MAP_CONFIG_LOADED } from '../../../actions/config';
import { SET_CONTROL_PROPERTY, TOGGLE_CONTROL } from '../../../actions/controls';
import {
    MOVE_TIME,
    SET_CURRENT_TIME,
    SET_OFFSET_TIME,
    UPDATE_LAYER_DIMENSION_DATA
} from '../../../actions/dimension';
import {
    ADD_LAYER,
    CHANGE_LAYER_PROPERTIES,
    REMOVE_LAYER,
    REMOVE_NODE,
    UPDATE_NODE
} from '../../../actions/layers';
import {
    CLICK_ON_MAP,
    registerEventListener,
    unRegisterEventListener
} from '../../../actions/map';
import {
    changeMapInfoState,
    hideMapinfoMarker,
    purgeMapInfoResults
} from '../../../actions/mapInfo';
import {
    UPDATE_MAP_LAYOUT,
    updateDockPanelsList,
    updateMapLayout
} from '../../../actions/maplayout';
import {
    CLEAR_TIME_SERIES,
    NCWMS_PROBED,
    QUERY_TIME_SERIES,
    SELECT_LAYER,
    SETUP,
    TEAR_DOWN,
    clearTimeSeries,
    closeDock,
    ncWmsProbed,
    queryTimeSeries,
    setLoading,
    setPoint,
    timeSeriesError,
    timeSeriesLoaded
} from '../actions/timeSeries';
import { layersSelector } from '../../../selectors/layers';
import { mapSelector } from '../../../selectors/map';
import { mapInfoEnabledSelector } from '../../../selectors/mapInfo';
import {
    isListeningClickSelector,
    isTimeSeriesEnabledSelector,
    pointSelector,
    probesSelector,
    resolvedTimeRangeSelector,
    resultSelector,
    selectedTimeSeriesLayerSelector,
    timeDataMapSelector
} from '../selectors/timeSeries';
import { getLayerUrl } from '../../../utils/LayersUtils';
import { DEFAULT_PANEL_WIDTH, getBoundingSidebarRect } from '../../../utils/LayoutUtils';
import {
    CONTROL_NAME,
    TIME_SERIES_MARKER_LAYER_ID,
    TIME_SERIES_OWNER
} from '../constants';
import {
    buildGetTimeSeriesRequest,
    getTimeSeriesFilename,
    needsNcWmsProbe,
    normalizeBaseWmsUrl,
    parseOGCServiceException,
    parseTimeSeriesCSV,
    probeNcWmsSupport
} from '../utils/TimeSeriesUtils';

const OFFSET = DEFAULT_PANEL_WIDTH;
let disabledMapInfoByTimeSeries = false;

/**
 * Creates an action to render or update the clicked coordinate marker overlay
 * @param {object} point - The clicked map point containing `latlng`
 * @returns {object} The updateAdditionalLayer action
 */
const createMarkerOverlayAction = (point) => {
    const lat = point?.latlng?.lat;
    const lng = point?.latlng?.lng;
    const feature = {
        type: 'Feature',
        geometry: {
            type: 'Point',
            coordinates: [lng, lat]
        },
        properties: {
            id: 'point'
        }
    };
    return updateAdditionalLayer(
        TIME_SERIES_MARKER_LAYER_ID,
        TIME_SERIES_OWNER,
        'overlay',
        {
            id: TIME_SERIES_MARKER_LAYER_ID,
            features: [feature],
            type: 'vector',
            style: {
                format: 'geostyler',
                body: {
                    name: '',
                    rules: [{
                        name: 'point-rule',
                        filter: ['==', 'id', 'point'],
                        symbolizers: [{
                            kind: 'Icon',
                            image: defaultIcon,
                            opacity: 1,
                            size: 32,
                            anchor: 'bottom',
                            rotate: 0,
                            msBringToFront: true,
                            msHeightReference: 'none',
                            symbolizerId: 'time-series-point'
                        }]
                    }]
                }
            },
            name: 'TimeSeriesPoint',
            visibility: true
        }
    );
};

/**
 * Registers TimeSeries map click listening and temporarily suppresses Identify while active
 * @param {object} state - The Redux state
 * @returns {object[]} Actions to activate point-picking mode
 */
const activatePickActions = (state) => {
    if (mapInfoEnabledSelector(state)) {
        disabledMapInfoByTimeSeries = true;
    }
    return [
        registerEventListener('click', CONTROL_NAME),
        purgeMapInfoResults(),
        hideMapinfoMarker(),
        changeMapInfoState(false)
    ];
};

/**
 * Unregisters TimeSeries click listening, clears marker/results, and restores Identify if suppressed
 * @returns {object[]} Actions to deactivate point-picking mode
 */
const deactivatePickActions = () => {
    const restoreIdentify = disabledMapInfoByTimeSeries;
    disabledMapInfoByTimeSeries = false;
    return [
        unRegisterEventListener('click', CONTROL_NAME),
        removeAdditionalLayer({ id: TIME_SERIES_MARKER_LAYER_ID, owner: TIME_SERIES_OWNER }),
        clearTimeSeries(),
        ...(restoreIdentify ? [changeMapInfoState(true)] : [])
    ];
};

/**
 * Combines pick-mode teardown with dock panel layout removal
 * @returns {object[]} Cleanup actions
 */
const deactivateCleanupActions = () => [
    ...deactivatePickActions(),
    updateDockPanelsList(CONTROL_NAME, 'remove', 'right')
];

/**
 * Probes unique WMS endpoints once when time-enabled WMS layers are loaded/added
 * or when the TimeSeries tool opens.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `SETUP`, `MAP_CONFIG_LOADED`, `ADD_LAYER`, `CHANGE_LAYER_PROPERTIES`, `UPDATE_NODE`, `UPDATE_LAYER_DIMENSION_DATA`, `TOGGLE_CONTROL`, `SET_CONTROL_PROPERTY`
 * @return {external:Observable}
 */
export const timeSeriesProbeNcWmsEpic = (action$, store) =>
    action$.ofType(
        SETUP,
        MAP_CONFIG_LOADED,
        ADD_LAYER,
        CHANGE_LAYER_PROPERTIES,
        UPDATE_NODE,
        UPDATE_LAYER_DIMENSION_DATA,
        TOGGLE_CONTROL,
        SET_CONTROL_PROPERTY
    )
        .filter((action) => {
            if (action.type === TOGGLE_CONTROL || action.type === SET_CONTROL_PROPERTY) {
                return action.control === CONTROL_NAME;
            }
            return true;
        })
        .mergeMap(() => {
            const state = store.getState();
            const layers = layersSelector(state);
            const probes = probesSelector(state);
            const timeDataMap = timeDataMapSelector(state) || {};

            const candidates = uniqBy(
                layers
                    .filter((layer) => needsNcWmsProbe(layer, probes, timeDataMap[layer.id]))
                    .map((layer) => ({ url: normalizeBaseWmsUrl(getLayerUrl(layer)), layer }))
                    .filter(({ url }) => !!url),
                'url'
            );

            if (!candidates.length) {
                return Rx.Observable.empty();
            }

            return Rx.Observable.from(candidates)
                .mergeMap(({ url, layer }) =>
                    Rx.Observable.fromPromise(probeNcWmsSupport(url, { layer }))
                        .filter((supported) => supported !== null)
                        .map((supported) => ncWmsProbed(url, supported))
                );
        });

/**
 * Activates / deactivates map click listening and dock layout when TimeSeries tool is toggled.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `TOGGLE_CONTROL` and `SET_CONTROL_PROPERTY`
 * @return {external:Observable}
 */
export const timeSeriesToggleControlEpic = (action$, store) =>
    action$.ofType(TOGGLE_CONTROL, SET_CONTROL_PROPERTY)
        .filter((action) => {
            if (action.type === TOGGLE_CONTROL) {
                return action.control === CONTROL_NAME && (!action.property || action.property === 'enabled');
            }
            return action.control === CONTROL_NAME && action.property === 'enabled';
        })
        .switchMap(() => {
            const state = store.getState();
            if (isTimeSeriesEnabledSelector(state)) {
                return Rx.Observable.from([
                    updateDockPanelsList(CONTROL_NAME, 'add', 'right'),
                    ...activatePickActions(state)
                ]);
            }
            return Rx.Observable.from(deactivateCleanupActions());
        });

/**
 * Ensures click listening and Identify suppression stay active while TimeSeries dock is open.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `ADD_LAYER`, `REMOVE_LAYER`, `CHANGE_LAYER_PROPERTIES`, `UPDATE_NODE`, `UPDATE_LAYER_DIMENSION_DATA`, `NCWMS_PROBED`
 * @return {external:Observable}
 */
export const timeSeriesSyncPointPickEpic = (action$, store) =>
    action$.ofType(
        ADD_LAYER,
        REMOVE_LAYER,
        REMOVE_NODE,
        CHANGE_LAYER_PROPERTIES,
        UPDATE_NODE,
        UPDATE_LAYER_DIMENSION_DATA,
        NCWMS_PROBED
    )
        .filter(() => isTimeSeriesEnabledSelector(store.getState()))
        .switchMap(() => {
            const state = store.getState();
            const actions = [];
            if (!isListeningClickSelector(state) || mapInfoEnabledSelector(state)) {
                actions.push(...activatePickActions(state));
            }
            if (!selectedTimeSeriesLayerSelector(state) && (pointSelector(state) || resultSelector(state))) {
                actions.push(clearTimeSeries());
            }
            return actions.length ? Rx.Observable.from(actions) : Rx.Observable.empty();
        });

/**
 * Cleans up listeners, marker overlay and dock layout when plugin unmounts.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `TEAR_DOWN`
 * @return {external:Observable}
 */
export const timeSeriesTearDownEpic = (action$) =>
    action$.ofType(TEAR_DOWN)
        .switchMap(() => Rx.Observable.from([
            closeDock(),
            ...deactivateCleanupActions()
        ]));

/**
 * Removes marker when results are cleared manually.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `CLEAR_TIME_SERIES`
 * @return {external:Observable}
 */
export const timeSeriesClearMarkerEpic = (action$) =>
    action$.ofType(CLEAR_TIME_SERIES)
        .map(() => removeAdditionalLayer({ id: TIME_SERIES_MARKER_LAYER_ID, owner: TIME_SERIES_OWNER }));

/**
 * Reserves right dock offset in map layout while the TimeSeries dock is open.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `UPDATE_MAP_LAYOUT`
 * @return {external:Observable}
 */
export const timeSeriesMapLayoutEpic = (action$, store) =>
    action$.ofType(UPDATE_MAP_LAYOUT)
        .filter(({ source }) => isTimeSeriesEnabledSelector(store.getState()) && source !== CONTROL_NAME)
        .map(({ layout }) => {
            const boundingSidebarRect = getBoundingSidebarRect(layout);
            const action = updateMapLayout({
                ...layout,
                right: OFFSET + boundingSidebarRect.right,
                boundingMapRect: {
                    ...(layout.boundingMapRect || {}),
                    right: OFFSET + boundingSidebarRect.right
                },
                boundingSidebarRect,
                rightPanel: true
            });
            return { ...action, source: CONTROL_NAME };
        });

/**
 * Handles map clicks while TimeSeries point-pick mode is active.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `CLICK_ON_MAP`
 * @return {external:Observable}
 */
export const timeSeriesClickOnMapEpic = (action$, store) =>
    action$.ofType(CLICK_ON_MAP)
        .filter(({ point }) => {
            const state = store.getState();
            return !!point?.latlng
                && isTimeSeriesEnabledSelector(state)
                && isListeningClickSelector(state);
        })
        .switchMap(({ point }) => Rx.Observable.from([
            setPoint(point),
            createMarkerOverlayAction(point),
            queryTimeSeries({ point })
        ]));

/**
 * Executes a GetTimeSeries WMS request with one fallback from built-in `raster` style
 * to the server default style when `StyleNotDefined` is returned.
 * @param {object} layer - The target MapStore WMS layer
 * @param {object} params - Request parameters (`map`, `point`, `time`, `styles`)
 * @returns {Promise<object>} Parsed time series dataset and effective style
 */
const executeGetTimeSeries = (layer, { map, point, time, styles }) => {
    const { url, request } = buildGetTimeSeriesRequest(layer, {
        map,
        point,
        time,
        styles
    });
    return axios.get(url, {
        params: request,
        _msAuthSourceId: layer?.security?.sourceId,
        validateStatus: (status) => status >= 200 && status < 500
    }).then((response) => {
        const exc = parseOGCServiceException(response.data);
        if (exc) {
            // If built-in 'raster' style does not exist on this WMS server, fall back once to server default style
            if (exc.code === 'StyleNotDefined' && request.styles === 'raster') {
                return executeGetTimeSeries(layer, { map, point, time, styles: '' });
            }
            throw new Error(exc.message || exc.code || 'WMS GetTimeSeries Error');
        }
        if (response.status >= 400) {
            throw new Error(response.statusText || `HTTP ${response.status}`);
        }
        return {
            parsed: parseTimeSeriesCSV(response.data),
            stylesUsed: request.styles
        };
    });
};

/**
 * Fetches GetTimeSeries CSV on point query or layer selection changes.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `QUERY_TIME_SERIES` and `SELECT_LAYER`
 * @return {external:Observable}
 */
export const timeSeriesFetchTimeSeriesEpic = (action$, store) =>
    action$.ofType(QUERY_TIME_SERIES, SELECT_LAYER)
        .filter((action) => action.type === QUERY_TIME_SERIES || !!pointSelector(store.getState()))
        .switchMap((action) => {
            const state = store.getState();
            const layer = selectedTimeSeriesLayerSelector(state);
            const point = action.point || pointSelector(state);
            if (!layer) {
                return Rx.Observable.of(timeSeriesError({ msgId: 'timeSeries.errors.noSupportedLayer' }));
            }
            if (!point?.latlng) {
                return Rx.Observable.empty();
            }
            const range = resolvedTimeRangeSelector(state);
            if (!range?.timeParam) {
                return Rx.Observable.of(timeSeriesError({ msgId: 'timeSeries.errors.missingTimeRange' }));
            }

            const map = mapSelector(state);

            return Rx.Observable.fromPromise(
                executeGetTimeSeries(layer, {
                    map,
                    point,
                    time: range.timeParam
                })
            )
                .map(({ parsed, stylesUsed }) => timeSeriesLoaded({
                    ...parsed,
                    layerId: layer.id,
                    point,
                    timeParam: range.timeParam,
                    start: range.start,
                    end: range.end,
                    stylesUsed,
                    filename: getTimeSeriesFilename(layer, 'csv')
                }))
                .startWith(setLoading(true))
                .catch((err) => Rx.Observable.of(timeSeriesError(
                    err?.message ? { message: err.message } : { msgId: 'timeSeries.errors.loadingError' }
                )));
        });

/**
 * Re-queries GeoServer GetTimeSeries when MapStore Timeline range changes.
 * In single-instant Timeline mode (no offsetTime), keeps full layer series and moves only the
 * vertical cursor indicator on the Plotly chart to avoid redundant server requests.
 * @memberof epics.timeSeries
 * @param {external:Observable} action$ manages `SET_CURRENT_TIME`, `SET_OFFSET_TIME`, `MOVE_TIME`
 * @return {external:Observable}
 */
export const timeSeriesTimelineSyncEpic = (action$, store) =>
    action$.ofType(SET_CURRENT_TIME, SET_OFFSET_TIME, MOVE_TIME)
        .debounceTime(250)
        .filter(() => {
            const state = store.getState();
            if (
                !isTimeSeriesEnabledSelector(state)
                || !pointSelector(state)
                || !selectedTimeSeriesLayerSelector(state)
            ) {
                return false;
            }
            const nextRange = resolvedTimeRangeSelector(state);
            const loadedResult = resultSelector(state);
            return !!nextRange?.timeParam && nextRange.timeParam !== loadedResult?.timeParam;
        })
        .map(() => queryTimeSeries());
