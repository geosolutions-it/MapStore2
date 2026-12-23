/**
 * Copyright 2015-2016, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import { MAP_CONFIG_LOADED } from '../actions/config';
import { RESET_CONTROLS } from '../actions/controls';
import {
    ERROR_FEATURE_INFO,
    EXCEPTIONS_FEATURE_INFO,
    LOAD_FEATURE_INFO,
    CHANGE_MAPINFO_STATE,
    NEW_MAPINFO_REQUEST,
    SKIP_MAPINFO_REQUEST,
    PURGE_MAPINFO_RESULTS,
    CHANGE_MAPINFO_FORMAT,
    SHOW_MAPINFO_MARKER,
    HIDE_MAPINFO_MARKER,
    SHOW_REVERSE_GEOCODE,
    HIDE_REVERSE_GEOCODE,
    NO_QUERYABLE_LAYERS,
    CLEAR_WARNING,
    FEATURE_INFO_CLICK,
    TOGGLE_HIGHLIGHT_FEATURE,
    CHANGE_PAGE,
    TOGGLE_MAPINFO_STATE,
    UPDATE_CENTER_TO_MARKER,
    TOGGLE_EMPTY_MESSAGE_GFI,
    CHANGE_FORMAT,
    TOGGLE_SHOW_COORD_EDITOR,
    SET_CURRENT_EDIT_FEATURE_QUERY,
    SET_MAP_TRIGGER,
    SET_SHOW_IN_MAP_POPUP,
    INIT_PLUGIN
} from '../actions/mapInfo';
import { VISUALIZATION_MODE_CHANGED } from '../actions/maptype';

import { getValidator } from '../utils/MapInfoUtils';
import { VisualizationModes } from '../utils/MapTypeUtils';

function getResponseSelection(state, responses, requestCount) {
    const validator = getValidator(state.configuration?.infoFormat);
    const isValid = response => validator.getValidResponses([response]).length > 0;
    // Keep a layer the user has already selected as more results arrive.
    if (isValid(responses[state.index])) {
        return { loaded: true, index: state.index };
    }
    for (let index = 0; index < requestCount; index++) {
        const response = responses[index];
        if (response === undefined) {
            // A higher layer can still take priority over the results below it.
            return { loaded: undefined, index: undefined };
        }
        if (isValid(response)) {
            return { loaded: true, index };
        }
    }
    return { loaded: true, index: undefined };
}

function receiveResponse(state, action) {
    const { requests = [] } = state;
    const requestIndex = requests.findIndex(({reqId}) => reqId === action.reqId);
    if (requestIndex === -1) {
        return state;
    }

    const isPopup = state.configuration?.trigger === 'hover' || state.showInMapPopup;
    const failed = action.type !== LOAD_FEATURE_INFO;
    const responses = (state.responses || []).slice();
    if (failed && (isPopup || state.showAllResponses)) {
        // These modes omit requests that could not return a response.
        const remainingRequests = requests.filter((_, index) => index !== requestIndex);
        if (isPopup) {
            return {
                ...state,
                requests: remainingRequests,
                responses: responses.filter(response => response?.reqId !== action.reqId)
            };
        }
        responses.splice(requestIndex, 1);
        const index = state.index > requestIndex ? state.index - 1 : state.index;
        return { ...state, requests: remainingRequests, responses, index };
    }

    const response = failed ? { reqId: action.reqId, failed: true } : {
        layerMetadata: action.layerMetadata,
        viewResponses: action.viewResponses,
        layer: action.layer,
        reqId: action.reqId
    };
    if (isPopup) {
        responses.push(response);
    } else {
        responses[requestIndex] = response;
    }
    const selection = isPopup || state.showAllResponses
        ? { loaded: true, index: state.index || 0 }
        : getResponseSelection(state, responses, requests.length);
    return { ...state, ...selection, responses };
}
const initState = {
    enabled: true,
    configuration: {}
};

/**
 * Manages the map info tool state. Contains configurations and responses.
 * @prop {boolean} [enabled=true] if true, the info tool is enabled by default
 * @prop {object} [highlightStyle] customize style for highlight. Can be customized this way
 * ```
 * {
 *     color: '#3388ff',
 *     weight: 4,
 *     radius: 4,
 *     dashArray: '',
 *     fillColor: '#3388ff',
 *     fillOpacity: 0.2
 * }
 * ```
 * @prop {object} configuration contains the configuration for getFeatureInfo tool.
 * @prop {boolean} showInMapPopup if true, the results are always shown in a popup (if configuration.hover = true, they are by default)
 * @prop {array} requests the requests performed, one entry for every queried layer. Here a sample:
 * ```javascript
 * {
 *     reqId: '4e030000-514a-11e9-90f1-3db233bf30bf'
 * }
 * ```
 * @prop {array} responses the responses to the requests performed, with the response of every
 * configured feature info view keyed by view id. This is a sample response
 * ```javascript
 * {
 *     reqId: '4e030000-514a-11e9-90f1-3db233bf30bf',
 *     viewResponses: {
 *         properties: {
 *             response: { features: [] },
 *             queryParams: {
 *                 service: 'WMS',
 *                 version: '1.1.1',
 *                 request: 'GetFeatureInfo',
 *                 query_layers: 'tiger:poi',
 *                 info_format: 'application/json',
 *                 ENV: 'locale:it'
 *             }
 *         }
 *     },
 *     layer: {},
 *     layerMetadata: {
 *         title: 'Manhattan (NY) points of interest',
 *         viewer: {},
 *         featureInfo: { views: [] }
 *     }
 * }
 * ```
 * @prop {object} clickPoint the clicked point. Contains the `pixel` clicked (x,y), the coordinates of the clicked point `latlng` (latlng) and `modifiers` (buttons pressed when clicked)
 * @prop {object} clickLayer used to query vector layers
 * @example
 * {
 *       enabled: true,
 *       highlightStyle: {
 *           color: '#3388ff',
 *           weight: 4,
 *           radius: 4,
 *           dashArray: '',
 *           fillColor: '#3388ff',
 *           fillOpacity: 0.2
 *       },
 *       configuration: {},
 *       showMarker: true,
 *       responses: [
 *           // ...array of responses
 *       ],
 *       requests: [
 *           // ...requests
 *       ],
 *       centerToMarker: 'disabled',
 *       clickPoint: {
 *           pixel: {
 *               x: 873,
 *               y: 576
 *           },
 *           latlng: {
 *               lat: 40.71190648169588,
 *               lng: -74.00854110717773
 *           },
 *           modifiers: {
 *               alt: false,
 *               ctrl: false,
 *               shift: false
 *           }
 *       },
 *       clickLayer: null,
 *       index: 0
 *   }
 *
 * @memberof reducers
 */
function mapInfo(state = initState, action) {
    switch (action.type) {
    case NO_QUERYABLE_LAYERS:
        return Object.assign({}, state, {
            warning: 'NO_QUERYABLE_LAYERS'
        });
    case CLEAR_WARNING:
        return Object.assign({}, state, {
            warning: null
        });
    case CHANGE_MAPINFO_STATE:
        return Object.assign({}, state, {
            enabled: action.enabled
        });
    case TOGGLE_MAPINFO_STATE:
        return Object.assign({}, state, {
            enabled: !state.enabled
        });
    case CHANGE_PAGE: {
        return Object.assign({}, state, {
            index: action.index
        });
    }
    case TOGGLE_HIGHLIGHT_FEATURE: {
        return Object.assign({}, state, {
            highlight: action.enabled
        });
    }
    case NEW_MAPINFO_REQUEST: {
        const {reqId} = action;
        const requests = state.requests || [];
        return Object.assign({}, state, {
            requests: [...requests, {reqId}],
            ...(state.index === undefined && {loaded: undefined})
        });
    }
    case PURGE_MAPINFO_RESULTS: {
        const {loaded, index, ...others} = state;
        return {...others, queryableLayers: [], responses: [], requests: [] };
    }
    case LOAD_FEATURE_INFO:
    case EXCEPTIONS_FEATURE_INFO:
    case ERROR_FEATURE_INFO:
    case SKIP_MAPINFO_REQUEST:
        return receiveResponse(state, action);
    case FEATURE_INFO_CLICK: {
        return Object.assign({}, state, {
            clickPoint: action.point,
            clickLayer: action.layer || null,
            itemId: action.itemId || null,
            overrideParams: action.overrideParams || null,
            filterNameList: action.filterNameList || null
        });
    }
    case CHANGE_MAPINFO_FORMAT: {
        return {...state,
            configuration: {
                ...state.configuration,
                infoFormat: action.infoFormat
            }
        };
    }
    case SHOW_MAPINFO_MARKER: {
        return Object.assign({}, state, {
            showMarker: true
        });
    }
    case HIDE_MAPINFO_MARKER: {
        return Object.assign({}, state, {
            showMarker: false
        });
    }
    case SHOW_REVERSE_GEOCODE: {
        return Object.assign({}, state, {
            showModalReverse: true,
            reverseGeocodeData: action.reverseGeocodeData
        });
    }
    case HIDE_REVERSE_GEOCODE: {
        return Object.assign({}, state, {
            showModalReverse: false,
            reverseGeocodeData: undefined
        });
    }
    case RESET_CONTROLS: {
        return Object.assign({}, state, {
            showMarker: false,
            responses: [],
            requests: [],
            configuration: {
                ...state.configuration,
                trigger: "click"
            }
        });
    }
    case UPDATE_CENTER_TO_MARKER: {
        return Object.assign({}, state, {
            centerToMarker: action.status
        });
    }
    case TOGGLE_EMPTY_MESSAGE_GFI: {
        return {...state, configuration: {
            ...state.configuration, showEmptyMessageGFI: !state.configuration.showEmptyMessageGFI
        }
        };
    }
    case MAP_CONFIG_LOADED: {
        const defaultConfiguration = state.defaultConfiguration || state.configuration || {};
        return {
            ...state,
            defaultConfiguration,
            configuration: action.config?.mapInfoConfiguration || defaultConfiguration
        };
    }
    case CHANGE_FORMAT: {
        return {
            ...state,
            formatCoord: action.format
        };
    }
    case TOGGLE_SHOW_COORD_EDITOR: {
        return {
            ...state,
            showCoordinateEditor: !action.showCoordinateEditor
        };
    }
    case SET_CURRENT_EDIT_FEATURE_QUERY: {
        return {
            ...state,
            currentEditFeatureQuery: action.query
        };
    }
    case SET_MAP_TRIGGER: {
        return {
            ...state,
            configuration: {
                ...state.configuration,
                trigger: action.trigger
            }
        };
    }
    case SET_SHOW_IN_MAP_POPUP: {
        return {
            ...state,
            showInMapPopup: action.value // this is global, actually not saved in map configuration (configuration part)
        };
    }
    case VISUALIZATION_MODE_CHANGED: {
        if (action.visualizationMode === VisualizationModes._3D) {
            return {
                ...state,
                configuration: {
                    ...state.configuration,
                    trigger: "click"
                }
            };
        }
        return state;
    }
    case INIT_PLUGIN: {
        return {
            ...state,
            ...action.cfg,
            configuration: {
                ...state.configuration,
                ...(action.cfg?.configuration)
            }
        };
    }
    default:
        return state;
    }
}

export default mapInfo;
