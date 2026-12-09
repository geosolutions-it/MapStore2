
/**
 * Copyright 2015, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import * as Rx from 'rxjs';
import MockAdapter from 'axios-mock-adapter';
import axios from '../../libs/ajax';
import { API } from '../../api/searchText';
import { reproject } from '../../utils/CoordinatesUtils';
import { layerSelectorWithMarkers } from '../../selectors/layers';

import { head, last } from 'lodash';
import configureMockStore from 'redux-mock-store';
import { createEpicMiddleware, combineEpics } from 'redux-observable';

import {
    textSearch,
    addMarker, TEXT_SEARCH_RESET,
    TEXT_SEARCH_UPDATE_MARKER,
    selectSearchItem,
    TEXT_SEARCH_RESULTS_LOADED,
    TEXT_SEARCH_LOADING,
    TEXT_SEARCH_ADD_MARKER,
    TEXT_SEARCH_RESULTS_PURGE,
    TEXT_SEARCH_NESTED_SERVICES_SELECTED,
    TEXT_SEARCH_TEXT_CHANGE,
    TEXT_SEARCH_ERROR,
    SEARCH_LAYER_WITH_FILTER,
    ZOOM_ADD_POINT,
    zoomAndAddPoint,
    searchLayerWithFilter,
    showGFI, scheduleSearchLayerWithFilter
} from '../../actions/search';

import { SHOW_NOTIFICATION } from '../../actions/notifications';
import { FEATURE_INFO_CLICK, SHOW_MAPINFO_MARKER, loadFeatureInfo, UPDATE_CENTER_TO_MARKER } from '../../actions/mapInfo';
import { CHANGE_MAP_CRS, ZOOM_TO_EXTENT, ZOOM_TO_POINT } from '../../actions/map';
import { UPDATE_ADDITIONAL_LAYER } from '../../actions/additionallayers';
import {
    searchEpic,
    refreshSearchOnMapCrsChange,
    searchItemSelected,
    zoomAndAddPointEpic,
    searchOnStartEpic,
    textSearchShowGFIEpic,
    delayedSearchEpic,
    getFeatureInfoOfSelectedItem
} from '../search';
const rootEpic = combineEpics(searchEpic, searchItemSelected, zoomAndAddPointEpic, searchOnStartEpic, textSearchShowGFIEpic);
const epicMiddleware = createEpicMiddleware(rootEpic);
const mockStore = configureMockStore([epicMiddleware]);

const SEARCH_NESTED = 'SEARCH NESTED';
const TEST_NESTED_PLACEHOLDER = 'TEST_NESTED_PLACEHOLDER';
const STATE_NAME = 'STATE_NAME';

import { testEpic, testCombinedEpicStream, addTimeoutEpic, TEST_TIMEOUT } from './epicTestUtils';
import {addLayer} from "../../actions/layers";
import { ADD_MAP_POPUP } from '../../actions/mapPopups';

const nestedService = {
    nestedPlaceholder: TEST_NESTED_PLACEHOLDER
};
const TEXT = "Dinagat Islands";
const item = {
    "type": "Feature",
    "bbox": [125, 10, 126, 11],
    "geometry": {
        "type": "Point",
        "coordinates": [125.6, 10.1]
    },
    "properties": {
        "name": TEXT
    },
    "__SERVICE__": {
        searchTextTemplate: "${properties.name}",
        displayName: "${properties.name}",
        type: "wfs",
        options: {
            staticFilter: "${properties.name}"
        },
        nestedPlaceholder: SEARCH_NESTED,
        nestedPlaceholderMsgId: TEST_NESTED_PLACEHOLDER,
        then: [nestedService]
    }
};

describe('search Epics', () => {
    let store;
    beforeEach(() => {
        store = mockStore();
    });

    afterEach(() => {
        epicMiddleware.replaceEpic(rootEpic);
    });

    it('produces the search epic', (done) => {
        let action = {
            ...textSearch("TEST"),
            services: [{
                type: 'wfs',
                options: {
                    url: 'base/web/client/test-resources/wfs/Wyoming.json',
                    typeName: 'topp:states',
                    queriableAttributes: [STATE_NAME],
                    returnFullData: false
                }
            }]
        };

        store.dispatch( action );
        store.subscribe(() => {
            const actions = store.getActions();
            if (actions.length === 4) {
                expect(actions[1].type).toBe(TEXT_SEARCH_LOADING);
                expect(actions[2].type).toBe(TEXT_SEARCH_RESULTS_LOADED);
                expect(actions[3].type).toBe(TEXT_SEARCH_LOADING);
                done();
            }
        });
    });

    it('produces the selectSearchItem epic', () => {
        let action = selectSearchItem({
            "type": "Feature",
            "bbox": [125, 10, 126, 11],
            "geometry": {
                "type": "Point",
                "coordinates": [125.6, 10.1]
            },
            "properties": {
                "name": "Dinagat Islands"
            }
        }, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });

        store.dispatch( action );

        let actions = store.getActions();
        expect(actions.length).toBe(4);
        expect(actions[1].type).toBe(TEXT_SEARCH_RESULTS_PURGE);
        expect(actions[2].type).toBe(ZOOM_TO_EXTENT);
        expect(actions[3].type).toBe(TEXT_SEARCH_ADD_MARKER);
    });

    it('produces the selectSearchItem epic with maxZoomLevel', () => {
        let action = selectSearchItem({
            "type": "Feature",
            "bbox": [125, 10, 126, 11],
            "geometry": {
                "type": "Point",
                "coordinates": [125.6, 10.1]
            },
            "properties": {
                "name": "Dinagat Islands"
            },
            "__SERVICE__": {
                options: {
                    typeName: "gs:layername",
                    maxZoomLevel: 20
                }
            }
        }, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });

        store.dispatch( action );

        let actions = store.getActions();
        expect(actions.length).toBe(4);
        expect(actions[1].type).toBe(TEXT_SEARCH_RESULTS_PURGE);
        expect(actions[2].type).toBe(ZOOM_TO_EXTENT);
        expect(actions[2].maxZoom).toBe(20);
        expect(actions[3].type).toBe(TEXT_SEARCH_ADD_MARKER);
    });

    it('produces the selectSearchItem epic and GFI for all layers', () => {
        let selectSearchItemAction = selectSearchItem({
            "type": "Feature",
            "bbox": [125, 10, 126, 11],
            "geometry": {
                "type": "Point",
                "coordinates": [125.6, 10.1]
            },
            "properties": {
                "name": "Dinagat Islands"
            },
            "__SERVICE__": {
                launchInfoPanel: "all_layers",
                options: {
                    typeName: "gs:layername"
                }
            }
        }, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });

        store.dispatch( selectSearchItemAction );

        let actions = store.getActions();
        expect(actions.length).toBe(4);
        expect(actions[1].type).toBe(TEXT_SEARCH_RESULTS_PURGE);
        expect(actions[2].type).toBe(ZOOM_TO_EXTENT);
        expect(actions[3].type).toBe(TEXT_SEARCH_ADD_MARKER);
        let addMarkerAction = actions[3];
        const NUM_ACTIONS = 2;
        // epic 'getFeatureInfoOfSelectedItem' for getting feature info data
        testEpic(addTimeoutEpic(getFeatureInfoOfSelectedItem, 50), NUM_ACTIONS, addMarkerAction, (getInfoActions) => {
            expect(getInfoActions.length).toBe(2);
            expect(getInfoActions[0].type).toBe(TEST_TIMEOUT);
            expect(getInfoActions[1].type).toBe(FEATURE_INFO_CLICK);
            expect(getInfoActions[1].filterNameList).toEqual([]);
            expect(getInfoActions[1].layer).toEqual("gs:layername");
            expect(getInfoActions[1].ignoreVisibilityLimits).toEqual(true);
        });

    });


    it('produces the selectSearchItem epic and GFI for single layer', (done) => {
        let selectSearchItemAction = selectSearchItem({
            "id": "Feature_1",
            "type": "Feature",
            "bbox": [125, 10, 126, 11],
            "geometry": {
                "type": "LineString",
                "coordinates": [[100, 10], [100, 20]]
            },
            "properties": {
                "name": "Dinagat Islands"
            },
            "__SERVICE__": {
                launchInfoPanel: "single_layer",
                options: {
                    typeName: "gs:layername"
                }
            }
        }, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });

        store.dispatch( selectSearchItemAction );

        let actions = store.getActions();
        expect(actions.length).toBe(4);
        expect(actions[1].type).toBe(TEXT_SEARCH_RESULTS_PURGE);
        expect(actions[2].type).toBe(ZOOM_TO_EXTENT);
        expect(actions[3].type).toBe(TEXT_SEARCH_ADD_MARKER);
        let addMarkerAction = actions[3];
        const NUM_ACTIONS = 2;
        // epic 'getFeatureInfoOfSelectedItem' for getting feature info data
        testEpic(addTimeoutEpic(getFeatureInfoOfSelectedItem, 50), NUM_ACTIONS, addMarkerAction, (getInfoActions) => {
            expect(getInfoActions.length).toBe(2);
            expect(getInfoActions[0].type).toBe(TEST_TIMEOUT);
            expect(getInfoActions[1].type).toBe(FEATURE_INFO_CLICK);
            expect(getInfoActions[1].itemId).toEqual("Feature_1");
            expect(getInfoActions[1].filterNameList).toEqual(["gs:layername"]);
            expect(getInfoActions[1].overrideParams).toEqual({"gs:layername": {info_format: "text/html", featureid: "Feature_1", CQL_FILTER: undefined}}); // forces CQL FILTER to undefined (server do not support featureid + CQL_FILTER)
            expect(getInfoActions[1].layer).toEqual("gs:layername");
            expect(getInfoActions[1].ignoreVisibilityLimits).toEqual(true);
            done();
        }, {layers: {flat: [{name: "gs:layername", url: "base/web/client/test-resources/wms/GetFeature.json", visibility: true, featureInfo: {format: "HTML"}, queryable: true, type: "wms"}]}});
    });

    it('searchItemSelected epic with nested services', () => {
        let action = selectSearchItem(item, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });

        store.dispatch( action );

        let actions = store.getActions();
        expect(actions.length).toBe(6);
        let expectedActions = [ZOOM_TO_EXTENT, TEXT_SEARCH_ADD_MARKER, TEXT_SEARCH_RESULTS_PURGE, TEXT_SEARCH_NESTED_SERVICES_SELECTED, TEXT_SEARCH_TEXT_CHANGE ];
        let actionsType = actions.map(a => a.type);

        expectedActions.forEach((a) => {
            expect(actionsType.indexOf(a)).toNotBe(-1);
        });

        let zoomToExtentAction = actions.find(m => m.type === ZOOM_TO_EXTENT);
        expect(zoomToExtentAction.maxZoom).toExist();
        expect(zoomToExtentAction.maxZoom).toBe(21);
        expect(zoomToExtentAction.extent.length).toEqual(4);

        let testSearchNestedServicesSelectedAction = actions.filter(m => m.type === TEXT_SEARCH_NESTED_SERVICES_SELECTED)[0];
        expect(testSearchNestedServicesSelectedAction.services[0]).toEqual({
            ...nestedService,
            options: {
                item
            }
        });
        expect(testSearchNestedServicesSelectedAction.items).toEqual({
            placeholder: SEARCH_NESTED,
            placeholderMsgId: TEST_NESTED_PLACEHOLDER,
            text: TEXT
        });
        expect(actions.filter(m => m.type === TEXT_SEARCH_TEXT_CHANGE)[0].searchText).toBe(TEXT);

        // Zoom level from service
        action = selectSearchItem({
            ...item,
            "__SERVICE__": {
                ...item.__SERVICE__, options:
                    {
                        ...item.__SERVICE__.options,
                        maxZoomLevel: 15
                    }
            }}, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });
        store.dispatch( action );

        actions = store.getActions();
        zoomToExtentAction = actions.filter(m => m.type === ZOOM_TO_EXTENT)[1];
        expect(zoomToExtentAction.maxZoom).toExist();
        expect(zoomToExtentAction.maxZoom).toBe(15);
        expect(zoomToExtentAction.extent.length).toEqual(4);
    });

    it('searchItemSelected epic with a service with openFeatureInfoButtonEnabled=false', (done) => {
        let selectSearchItemAction = selectSearchItem({
            "id": "Feature_1",
            "type": "Feature",
            "bbox": [125, 10, 126, 11],
            "geometry": {
                "type": "LineString",
                "coordinates": [[100, 10], [100, 20]]
            },
            "properties": {
                "name": "Dinagat Islands"
            },
            "__SERVICE__": {
                launchInfoPanel: "single_layer",
                openFeatureInfoButtonEnabled: false,
                options: {
                    typeName: "gs:layername"
                }
            }
        }, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });
        store.dispatch( selectSearchItemAction );

        let actions = store.getActions();
        expect(actions.length).toBe(4);
        expect(actions[1].type).toBe(TEXT_SEARCH_RESULTS_PURGE);
        expect(actions[2].type).toBe(ZOOM_TO_EXTENT);
        expect(actions[3].type).toBe(TEXT_SEARCH_ADD_MARKER);
        let addMarkerAction = actions[3];
        const NUM_ACTIONS = 2;
        // epic 'getFeatureInfoOfSelectedItem' for getting feature info data
        testEpic(addTimeoutEpic(getFeatureInfoOfSelectedItem, 50), NUM_ACTIONS, addMarkerAction, (getInfoActions) => {
            expect(getInfoActions.length).toBe(2);
            expect(getInfoActions[0].type).toBe(TEST_TIMEOUT);
            expect(getInfoActions[1].type).toBe(FEATURE_INFO_CLICK);
            expect(getInfoActions[1].itemId).toEqual("Feature_1");
            expect(getInfoActions[1].filterNameList).toEqual(["gs:layername"]);
            expect(getInfoActions[1].overrideParams).toEqual({"gs:layername": {info_format: "text/html", featureid: "Feature_1", CQL_FILTER: undefined}}); // forces CQL FILTER to undefined (server do not support featureid + CQL_FILTER)
            expect(getInfoActions[1].layer).toEqual("gs:layername");
            expect(getInfoActions[1].ignoreVisibilityLimits).toEqual(true);
            done();
        }, {layers: {flat: [{name: "gs:layername", url: "base/web/client/test-resources/wms/GetFeature.json", visibility: true, featureInfo: {format: "HTML"}, queryable: true, type: "wms"}]}});
    });

    it('searchItemSelected epic with a service with openFeatureInfoButtonEnabled=true', (done) => {
        let selectSearchItemAction = selectSearchItem({
            "id": "Feature_1",
            "type": "Feature",
            "bbox": [125, 10, 126, 11],
            "geometry": {
                "type": "LineString",
                "coordinates": [[100, 10], [100, 20]]
            },
            "properties": {
                "name": "Dinagat Islands"
            },
            "__SERVICE__": {
                launchInfoPanel: "single_layer",
                openFeatureInfoButtonEnabled: true,
                options: {
                    typeName: "gs:layername"
                }
            }
        }, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });
        store.dispatch( selectSearchItemAction );

        let actions = store.getActions();
        expect(actions.length).toBe(4);
        expect(actions[1].type).toBe(TEXT_SEARCH_RESULTS_PURGE);
        expect(actions[2].type).toBe(ZOOM_TO_EXTENT);
        expect(actions[3].type).toBe(TEXT_SEARCH_ADD_MARKER);
        let addMarkerAction = actions[3];
        const NUM_ACTIONS = 2;
        // epic 'getFeatureInfoOfSelectedItem' for getting feature info data
        testEpic(addTimeoutEpic(getFeatureInfoOfSelectedItem, 50), NUM_ACTIONS, addMarkerAction, (getInfoActions) => {
            expect(getInfoActions.length).toBe(2);
            expect(getInfoActions[0].type).toBe(TEST_TIMEOUT);
            expect(getInfoActions[1].type).toBe(SHOW_MAPINFO_MARKER);
            done();
        }, {layers: {flat: [{name: "gs:layername", url: "base/web/client/test-resources/wms/GetFeature.json", visibility: true, featureInfo: {format: "HTML"}, queryable: true, type: "wms"}]}});
    });

    it('zoomAndAddPointEpic ADD addiditonalLayer and zoom to point', () => {
        let action = zoomAndAddPoint({x: 1, y: 0}, 10, "EPSG:4326");
        store.dispatch( action );
        let actions = store.getActions();
        expect(actions.length).toBe(3);
        let expectedActions = [ZOOM_ADD_POINT, UPDATE_ADDITIONAL_LAYER, ZOOM_TO_POINT ];
        let actionsType = actions.map(a => a.type);
        expectedActions.forEach((a) => {
            expect(actionsType.indexOf(a)).toNotBe(-1);
        });
    });

    it('geometry service', (done) => {
        // use the done function for asynchronus calls
        const itemWithoutGeom = {
            "type": "Feature",
            "properties": {
                "name": TEXT
            },
            "__SERVICE__": {
                searchTextTemplate: "${properties.name}",
                displayName: "${properties.name}",
                type: "wfs",
                options: {
                    staticFilter: "${properties.name}"
                },
                "geomService": {
                    type: 'wfs',
                    options: {
                        url: 'base/web/client/test-resources/wfs/Wyoming.json',
                        typeName: 'topp:states',
                        queriableAttributes: [STATE_NAME],
                        returnFullData: false
                    }
                }
            }
        };

        // needed for the changeMapView action
        let action = selectSearchItem(itemWithoutGeom, {
            size: {
                width: 200,
                height: 200
            },
            projection: "EPSG:4326"
        });

        store.dispatch( action );

        store.subscribe(() => {
            const actions = store.getActions();
            if (actions.length === 5) {
                const addMarkerAction = actions.filter(m => m.type === TEXT_SEARCH_ADD_MARKER)[0];

                expect(addMarkerAction).toExist();
                expect(addMarkerAction.markerPosition.geometry).toExist();

                done();
            }
        });
    });
    it('respond with correct service error when service type missing', (done) => {
        let action = {
            ...textSearch("TEST"),
            services: [{
                type: 'nom',
                options: {
                    url: 'base/web/client/test-resources/wfs/Wyoming.json',
                    typeName: 'topp:states',
                    queriableAttributes: [STATE_NAME],
                    returnFullData: false
                }
            }]
        };
        testEpic(searchEpic, 3, action, (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(3);
            expect(actions[0].type).toBe(TEXT_SEARCH_LOADING);
            expect(actions[0].loading).toBe(true);
            expect(actions[1].type).toBe(TEXT_SEARCH_ERROR);
            expect(actions[1].error).toExist();
            expect(actions[1].error.msgId).toBe('search.services_error');
            expect(actions[1].error.message).toBe('nom');
            expect(actions[2].type).toBe(TEXT_SEARCH_LOADING);
            expect(actions[2].loading).toBe(false);
            done();

        });
    });
    it('returns the results of the services that succeed and the error when one service fails', (done) => {
        let action = {
            ...textSearch("TEST"),
            services: [{
                type: 'wfs',
                options: {
                    url: 'base/web/client/test-resources/wfs/Wyoming.json',
                    typeName: 'topp:states',
                    queriableAttributes: [STATE_NAME],
                    returnFullData: false
                }
            }, {
                type: 'wfs',
                options: {
                    url: 'base/web/client/test-resources/wfs/notExisting.json',
                    typeName: 'topp:states',
                    queriableAttributes: [STATE_NAME],
                    returnFullData: false
                }
            }]
        };
        testEpic(searchEpic, 4, action, (actions) => {
            expect(actions.length).toBe(4);
            expect(actions[0].type).toBe(TEXT_SEARCH_LOADING);
            expect(actions[0].loading).toBe(true);
            expect(actions[1].type).toBe(TEXT_SEARCH_RESULTS_LOADED);
            expect(actions[1].results.length).toBe(1);
            expect(actions[2].type).toBe(TEXT_SEARCH_ERROR);
            expect(actions[2].error).toExist();
            expect(actions[2].error.msgId).toBe('search.services_error');
            expect(actions[3].type).toBe(TEXT_SEARCH_LOADING);
            expect(actions[3].loading).toBe(false);
            done();
        });
    });
    it('check the search result resorting is conservative and the number of results limited to maxResults', (done) => {
        const maxResults = 5;
        let action = {
            ...textSearch("TEST"),
            services: [{
                type: 'wfs',
                options: {
                    url: 'base/web/client/test-resources/wfs/Wyoming_18_results.json',
                    typeName: 'topp:states',
                    queriableAttributes: [STATE_NAME],
                    returnFullData: false
                }
            }],
            maxResults
        };

        const NUMBER_OF_ACTIONS = 4;
        testEpic(
            addTimeoutEpic(searchEpic, 100),
            NUMBER_OF_ACTIONS,
            [action],
            actions => {
                expect(actions.length).toBe(NUMBER_OF_ACTIONS);
                expect(actions[1].type).toBe(TEXT_SEARCH_LOADING);
                expect(actions[2].type).toBe(TEXT_SEARCH_RESULTS_LOADED);
                expect(actions[2].results.length).toBe(maxResults);
                expect(head(actions[2].results).id).toBe("states.1");
                expect(last(actions[2].results).id).toBe("states.5");
                expect(actions[3].type).toBe(TEXT_SEARCH_LOADING);
                done();
            }, {});
    });
    it('produces the search epic with two services with more results than default limit', (done) => {
        const maxResults = 5;
        let action = {
            ...textSearch("TEST"),
            services: [{
                type: 'wfs',
                options: {
                    url: 'base/web/client/test-resources/wfs/Wyoming_18_results.json',
                    typeName: 'topp:states',
                    queriableAttributes: [STATE_NAME],
                    returnFullData: false
                },
                priority: 2
            },
            {
                type: 'wfs',
                options: {
                    url: 'base/web/client/test-resources/wfs/Arizona_18_results.json',
                    typeName: 'topp:states',
                    queriableAttributes: [STATE_NAME],
                    returnFullData: false
                },
                priority: 1
            }],
            maxResults
        };

        const NUMBER_OF_ACTIONS = 5;
        testEpic(
            addTimeoutEpic(searchEpic, 100),
            NUMBER_OF_ACTIONS,
            [action],
            actions => {
                expect(actions.length).toBe(NUMBER_OF_ACTIONS);
                expect(actions[1].type).toBe(TEXT_SEARCH_LOADING);
                expect(actions[2].type).toBe(TEXT_SEARCH_RESULTS_LOADED);
                expect(actions[2].results.length).toBe(maxResults);
                expect(head(actions[2].results).id).toMatch(/^(states|states-ari).1$/);
                expect(last(actions[2].results).id).toMatch(/^(states|states-ari).5$/);
                expect(actions[3].type).toBe(TEXT_SEARCH_RESULTS_LOADED);
                expect(actions[3].results.length).toBe(maxResults);
                expect(head(actions[3].results).id).toBe("states-ari.1");
                expect(last(actions[3].results).id).toBe("states-ari.5");
                expect(actions[4].type).toBe(TEXT_SEARCH_LOADING);
                done();
            }, {});
    });
    it('searchOnStartEpic, return error for non queriable layers, with empty state', (done) => {
        let action = searchLayerWithFilter({layer: "layerName", cql_filter: "cql"});
        const NUM_ACTIONS = 1;
        testEpic(searchOnStartEpic, NUM_ACTIONS, action, (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(SHOW_NOTIFICATION);
            expect(actions[0].message).toBe("search.errors.nonQueriableLayers");
            done();
        });
    });
    it('searchOnStartEpic, return error for non queryable layers, with non queryable layer', (done) => {
        let action = searchLayerWithFilter({layer: "layerName", cql_filter: "cql"});
        const NUM_ACTIONS = 1;
        testEpic(searchOnStartEpic, NUM_ACTIONS, action, (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(SHOW_NOTIFICATION);
            expect(actions[0].message).toBe("search.errors.nonQueriableLayers");
            done();
        }, {layers: {flat: [{name: "layerName", url: "clearlyNotAUrl", visibility: true, queryable: false, type: "wms"}]}});
    });
    it('searchOnStartEpic, return error for wrong url in layer', (done) => {
        let action = searchLayerWithFilter({layer: "layerName", cql_filter: "cql"});
        const NUM_ACTIONS = 1;
        testEpic(searchOnStartEpic, NUM_ACTIONS, action, (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(SHOW_NOTIFICATION);
            expect(actions[0].message).toBe("search.errors.serverError");
            done();
        }, {layers: {flat: [{name: "layerName", url: "clearlyNotAUrl", visibility: true, queryable: true, type: "wms"}]}});
    });
    it('searchOnStartEpic, that sends a Getfeature and a GFI requests', (done) => {
        const testStore = {
            map: {
                projection: "EPSG:3857"
            },
            layers: {
                flat: [
                    {
                        name: "layerName",
                        url: "base/web/client/test-resources/wms/GetFeature.json",
                        visibility: true,
                        queryable: true,
                        type: "wms"
                    }
                ]
            }
        };
        let action = searchLayerWithFilter({layer: "layerName", cql_filter: "cql"});
        const NUM_ACTIONS = 2;
        testEpic(searchOnStartEpic, NUM_ACTIONS, action, (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(FEATURE_INFO_CLICK);
            expect(actions[0].bbox).toEqual([8.69736995, 44.46808721, 8.7002344, 44.4699759]);
            expect(actions[1].type).toBe(SHOW_MAPINFO_MARKER);
            done();
        }, testStore);
    });
    it('searchOnStartEpic, that sends a Getfeature and a GFI requests with queryParamZoomOption', (done) => {
        const testStore = {
            map: {
                projection: "EPSG:3857"
            },
            layers: {
                flat: [
                    {
                        name: "layerName",
                        url: "base/web/client/test-resources/wms/GetFeature.json",
                        visibility: true,
                        queryable: true,
                        type: "wms"
                    }
                ]
            }
        };
        const queryParamZoomOption = {
            overrideZoomLvl: 5,
            isCoordsProvided: false
        };
        let action = searchLayerWithFilter({layer: "layerName", cql_filter: "cql", queryParamZoomOption});
        const NUM_ACTIONS = 2;
        testEpic(searchOnStartEpic, NUM_ACTIONS, action, (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(FEATURE_INFO_CLICK);
            expect(actions[0].bbox).toEqual([8.69736995, 44.46808721, 8.7002344, 44.4699759]);
            expect(actions[0].queryParamZoomOption).toBe(queryParamZoomOption);
            expect(actions[1].type).toBe(SHOW_MAPINFO_MARKER);
            done();
        }, testStore);
    });
    it('searchOnStartEpic, that adds popup', (done) => {
        const testStore = {
            mapInfo: { showInMapPopup: true },
            map: {
                projection: "EPSG:3857"
            },
            layers: {
                flat: [
                    {
                        name: "layerName",
                        url: "base/web/client/test-resources/wms/GetFeature.json",
                        visibility: true,
                        queryable: true,
                        type: "wms"
                    }
                ]
            }
        };
        let action = searchLayerWithFilter({layer: "layerName", cql_filter: "cql"});
        const NUM_ACTIONS = 2;
        testEpic(
            searchOnStartEpic,
            NUM_ACTIONS,
            action,
            (actions) => {
                expect(actions).toExist();
                expect(actions.length).toBe(NUM_ACTIONS);
                expect(actions[0].type).toBe(FEATURE_INFO_CLICK);
                expect(actions[0].bbox).toEqual([8.69736995, 44.46808721, 8.7002344, 44.4699759]);
                const popupAction = actions[1];
                expect(popupAction.type).toBe(ADD_MAP_POPUP);
                expect(popupAction.popup?.autoPan).toBe(true);
                expect(popupAction.popup?.autoPanMargin).toBe(70);
                // reprojected values are compared with a tolerance because floating point
                // results of transcendental functions can differ across browser versions
                expect(popupAction.popup?.position?.coordinates?.[0]?.toFixed(6)).toBe(
                    (968346.2286324208).toFixed(6)
                );
                expect(popupAction.popup?.position?.coordinates?.[1]?.toFixed(6)).toBe(
                    (5538315.133325616).toFixed(6)
                );
                done();
            },
            testStore
        );
    });
    it('textSearchShowGFIEpic, it sends info format taken from layer', (done) => {
        let action = showGFI(
            {
                layer: "layerName",
                type: "Feature",
                bbox: [125, 10, 126, 11],
                geometry: {
                    type: "Point",
                    coordinates: [125.6, 10.1]
                },
                id: "layer_01",
                "__SERVICE__": {
                    launchInfoPanel: "single_layer",
                    openFeatureInfoButtonEnabled: true,
                    options: {
                        typeName: "layerName",
                        maxZoomLevel: 20
                    }
                }
            });
        const NUM_ACTIONS = 4;
        testEpic(textSearchShowGFIEpic, NUM_ACTIONS, [action, loadFeatureInfo()], (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(FEATURE_INFO_CLICK);
            expect(actions[0].overrideParams.layerName.info_format).toBe("text/html");
            expect(actions[0].overrideParams.layerName.featureid).toBe("layer_01");
            expect(actions[0].ignoreVisibilityLimits).toEqual(true);
            expect(actions[1].type).toBe(SHOW_MAPINFO_MARKER);
            expect(actions[2].type).toBe(TEXT_SEARCH_ADD_MARKER);
            expect(actions[3].type).toBe(ZOOM_TO_EXTENT);
            done();
        }, {layers: {flat: [{name: "layerName", url: "base/web/client/test-resources/wms/GetFeature.json", visibility: true, featureInfo: {format: "HTML"}, queryable: true, type: "wms"}]}});
    });
    it('textSearchShowGFIEpic, temporary disable center to marker', (done) => {
        let action = showGFI(
            {
                layer: "layerName",
                type: "Feature",
                bbox: [125, 10, 126, 11],
                geometry: {
                    type: "Point",
                    coordinates: [125.6, 10.1]
                },
                id: "layer_01",
                "__SERVICE__": {
                    launchInfoPanel: "single_layer",
                    openFeatureInfoButtonEnabled: true,
                    options: {
                        typeName: "layerName",
                        maxZoomLevel: 20
                    }
                }
            });
        const NUM_ACTIONS = 6;
        testEpic(textSearchShowGFIEpic, NUM_ACTIONS, [action, loadFeatureInfo()], (actions) => {
            expect(actions).toExist();
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(UPDATE_CENTER_TO_MARKER);
            expect(actions[0].status).toBe(false);
            expect(actions[1].type).toBe(FEATURE_INFO_CLICK);
            expect(actions[1].overrideParams.layerName.info_format).toBe("text/html");
            expect(actions[1].overrideParams.layerName.featureid).toBe("layer_01");
            expect(actions[1].ignoreVisibilityLimits).toEqual(true);
            expect(actions[2].type).toBe(SHOW_MAPINFO_MARKER);
            expect(actions[3].type).toBe(TEXT_SEARCH_ADD_MARKER);
            expect(actions[4].type).toBe(ZOOM_TO_EXTENT);
            expect(actions[5].type).toBe(UPDATE_CENTER_TO_MARKER);
            expect(actions[5].status).toBe(true);
            done();
        }, { mapInfo: {centerToMarker: true}, layers: {flat: [{name: "layerName", url: "base/web/client/test-resources/wms/GetFeature.json", visibility: true, featureInfo: {format: "HTML"}, queryable: true, type: "wms"}]}});
    });

    it('delayedSearchEpic', (done) => {
        const NUM_ACTIONS = 1;
        testEpic(delayedSearchEpic, NUM_ACTIONS,
            [
                scheduleSearchLayerWithFilter({ layer: 'layer1', cql_filter: "MM='nn'"}),
                addLayer({ name: 'layer1'})
            ],
            (actions) => {
                expect(actions).toExist();
                expect(actions.length).toBe(NUM_ACTIONS);
                expect(actions[0].type).toBe(SEARCH_LAYER_WITH_FILTER);
                expect(actions[0].layer).toBe('layer1');
                expect(actions[0].cql_filter).toBe("MM='nn'");
                done();
            }, {});
    });
    it('delayedSearchEpic with queryParamZoomOption', (done) => {
        const NUM_ACTIONS = 1;
        const queryParamZoomOption = {
            overrideZoomLvl: 5,
            isCoordsProvided: false
        };
        testEpic(delayedSearchEpic, NUM_ACTIONS,
            [
                scheduleSearchLayerWithFilter({ layer: 'layer1', cql_filter: "MM='nn'", queryParamZoomOption}),
                addLayer({ name: 'layer1'})
            ],
            (actions) => {
                expect(actions).toExist();
                expect(actions.length).toEqual(NUM_ACTIONS);
                expect(actions[0].type).toEqual(SEARCH_LAYER_WITH_FILTER);
                expect(actions[0].layer).toEqual('layer1');
                expect(actions[0].queryParamZoomOption).toEqual(queryParamZoomOption);
                expect(actions[0].cql_filter).toEqual("MM='nn'");
                done();
            }, {});
    });
    it('delayedSearchEpic - do not dispatch action once layer was added', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(addTimeoutEpic(delayedSearchEpic, 100), NUM_ACTIONS,
            [
                scheduleSearchLayerWithFilter({ layer: 'layer1', cql_filter: "MM='nn'"}),
                addLayer({ name: 'layer1'}),
                addLayer({ name: 'layer1'})
            ],
            (actions) => {
                expect(actions).toExist();
                expect(actions.length).toBe(NUM_ACTIONS);
                expect(actions[0].type).toBe(SEARCH_LAYER_WITH_FILTER);
                expect(actions[0].layer).toBe('layer1');
                expect(actions[0].cql_filter).toBe("MM='nn'");
                expect(actions[1].type).toBe(TEST_TIMEOUT);
                done();
            }, {});
    });

    it('delayedSearchEpic - dispatch action if another layer was added prior to the expected', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(addTimeoutEpic(delayedSearchEpic, 100), NUM_ACTIONS,
            [
                scheduleSearchLayerWithFilter({ layer: 'layer1', cql_filter: "MM='nn'"}),
                addLayer({ name: 'layer2'}),
                addLayer({ name: 'layer1'})
            ],
            (actions) => {
                expect(actions).toExist();
                expect(actions.length).toBe(NUM_ACTIONS);
                expect(actions[0].type).toBe(SEARCH_LAYER_WITH_FILTER);
                expect(actions[0].layer).toBe('layer1');
                expect(actions[0].cql_filter).toBe("MM='nn'");
                expect(actions[1].type).toBe(TEST_TIMEOUT);
                done();
            }, {});
    });
});

describe('WFS search CRS flow', () => {
    const service = (srsName) => ({ type: 'wfs', options: { srsName, typeName: 'test:layer' } });
    const feature = {
        type: 'Feature', properties: {},
        geometry: { type: 'Point', coordinates: [111319.49079327357, 222684.20850554405] }
    };
    const state = { map: { projection: 'EPSG:3857' }, layers: [{ name: 'test:layer', type: 'wms', visibility: true }] };

    let originalWfs;
    let mock;
    beforeEach(() => { originalWfs = API.Utils.getService('wfs'); });
    afterEach(() => {
        API.Utils.setService('wfs', originalWfs);
        mock?.restore();
        mock = undefined;
    });

    ['EPSG:3857', undefined].forEach(srsName => {
        it(`requests and records the effective CRS for ${srsName || 'legacy configuration'}`, done => {
            const configured = service(srsName);
            let requested;
            API.Utils.setService('wfs', (text, options) => {
                requested = options;
                return Promise.resolve([feature]);
            });
            testEpic(searchEpic, 3, textSearch('test', { services: [configured] }), actions => {
                const result = actions.find(a => a.type === TEXT_SEARCH_RESULTS_LOADED).results[0];
                expect(requested.srsName).toBe(srsName);
                expect(result.featuresCrs).toBe(srsName || 'EPSG:4326');
                expect(result.__SERVICE__).toBe(configured);
                expect(configured.options.srsName).toBe(srsName);
            }, state, done);
        });
    });

    it('opts into the map CRS without sending the flag to WFS or changing configured options', done => {
        const configured = { ...service('EPSG:4326'), options: { ...service('EPSG:4326').options, useCurrentMapCRS: true } };
        API.Utils.setService('wfs', (text, options) => {
            expect(options.srsName).toBe('EPSG:3857');
            expect(options.useCurrentMapCRS).toBe(undefined);
            return Promise.resolve([feature]);
        });
        testEpic(searchEpic, 3, textSearch('test', { services: [configured] }), actions => {
            expect(actions[1].results[0].featuresCrs).toBe('EPSG:3857');
            expect(configured.options.srsName).toBe('EPSG:4326');
        }, state, done);
    });

    ['EPSG:4326', undefined].forEach(srsName => {
        it(`falls back to ${srsName || 'EPSG:4326 by default'} on a WFS exception`, done => {
            mock = new MockAdapter(axios);
            mock.onAny().reply(config => config.params.srsName === 'EPSG:3857'
                ? [200, '<ows:ExceptionReport>Unsupported SRS</ows:ExceptionReport>']
                : [200, { type: 'FeatureCollection', features: [feature] }]);
            const configured = { type: 'wfs', options: { url: '/mock-wfs', typeName: 'test:layer', srsName, useCurrentMapCRS: true } };
            testEpic(searchEpic, 3, textSearch('test', { services: [configured] }), actions => {
                expect(mock.history.get.map(request => request.params.srsName)).toEqual(['EPSG:3857', 'EPSG:4326']);
                expect(actions[1].results[0].featuresCrs).toBe('EPSG:4326');
                expect(actions.some(action => action.type === TEXT_SEARCH_ERROR)).toBe(false);
            }, state, done);
        });
    });

    it('refreshes only the selected ID, removing text filters and pagination', done => {
        mock = new MockAdapter(axios);
        const selected = {
            ...feature, id: 'layer.12', featuresCrs: 'EPSG:4326',
            __SERVICE__: { type: 'wfs', options: {
                url: '/mock-wfs', typeName: 'test:layer', useCurrentMapCRS: true,
                srsName: 'EPSG:4326', staticFilter: "NAME='test'", startIndex: 50,
                cql_filter: "NAME='old'", filter: '<Filter/>', propertyName: 'NAME'
            } }
        };
        mock.onAny().reply(config => {
            expect(config.params.featureID).toBe('layer.12');
            expect(config.params.srsName).toBe('EPSG:3857');
            ['cql_filter', 'filter', 'startIndex', 'propertyName'].forEach(key => expect(config.params[key]).toBe(undefined));
            return [200, { type: 'FeatureCollection', features: [{ ...feature, id: 'layer.12' }] }];
        });
        testEpic(refreshSearchOnMapCrsChange, 1, { type: CHANGE_MAP_CRS, crs: 'EPSG:3857' }, actions => {
            expect(actions[0].type).toBe(TEXT_SEARCH_UPDATE_MARKER);
            expect(actions[0].markerPosition.featuresCrs).toBe('EPSG:3857');
            expect(actions[0].markerPosition.id).toBe(selected.id);
            expect(actions[0].markerPosition.bbox).toEqual([...feature.geometry.coordinates, ...feature.geometry.coordinates]);
            expect(mock.history.get.length).toBe(1);
        }, { ...state, search: { markerPosition: selected, searchText: 'test' } }, done);
    });

    it('repeats a chained geometry service and merges its geometries in the new CRS', done => {
        const selected = {
            ...feature, featuresCrs: 'EPSG:4326', properties: { code: 12 },
            __SERVICE__: { type: 'custom', geomService: {
                type: 'wfs', options: { srsName: 'EPSG:4326', useCurrentMapCRS: true, staticFilter: 'CODE=${properties.code}' }
            } }
        };
        const line = { ...feature, geometry: { type: 'LineString', coordinates: [[1000, 2000], [1100, 2200]] } };
        API.Utils.setService('wfs', (text, options) => {
            expect(options.staticFilter).toBe('CODE=12');
            expect(options.srsName).toBe('EPSG:3857');
            return Promise.resolve([line, line]);
        });
        testEpic(refreshSearchOnMapCrsChange, 1, { type: CHANGE_MAP_CRS, crs: 'EPSG:3857' }, actions => {
            const marker = actions[0].markerPosition;
            expect(marker.featuresCrs).toBe('EPSG:3857');
            expect(marker.geometry.type).toBe('GeometryCollection');
            expect(marker.geometry.geometries.length).toBe(2);
            expect(marker.__SERVICE__).toBe(selected.__SERVICE__);
            expect(marker.bbox).toEqual([1000, 2000, 1100, 2200]);
        }, { ...state, search: { markerPosition: selected } }, done);
    });

    it('keeps the previous marker when both refresh projections fail', done => {
        const requested = [];
        const selected = { ...feature, id: 'layer.12', featuresCrs: 'EPSG:4326', __SERVICE__: service('map') };
        API.Utils.setService('wfs', (text, options) => {
            requested.push(options.srsName);
            return Promise.reject(new Error('Offline'));
        });
        testEpic(addTimeoutEpic(refreshSearchOnMapCrsChange, 50), 1, { type: CHANGE_MAP_CRS, crs: 'EPSG:3857' }, actions => {
            expect(actions[0].type).toBe(TEST_TIMEOUT);
            expect(requested).toEqual(['EPSG:3857', 'EPSG:4326']);
        }, { ...state, search: { markerPosition: selected } }, done);
    });

    it('uses a configured non-geographic CRS as its fallback', done => {
        const requested = [];
        API.Utils.setService('wfs', (text, options) => {
            requested.push(options.srsName);
            return options.srsName === 'EPSG:4326' ? Promise.reject(new Error('Unsupported CRS')) : Promise.resolve([feature]);
        });
        const configured = { type: 'wfs', options: { srsName: 'EPSG:3857', useCurrentMapCRS: true } };
        testEpic(searchEpic, 3, textSearch('test', { services: [configured] }), actions => {
            expect(requested).toEqual(['EPSG:4326', 'EPSG:3857']);
            expect(actions[1].results[0].featuresCrs).toBe('EPSG:3857');
        }, { map: { projection: 'EPSG:4326' } }, done);
    });

    it('leaves fixed CRS and missing-ID selections unchanged', done => {
        let requested = false;
        API.Utils.setService('wfs', () => {
            requested = true;
            return Promise.resolve([feature]);
        });
        let selected = { ...feature, id: 'layer.12', featuresCrs: 'EPSG:4326', __SERVICE__: service('EPSG:4326') };
        const store = testEpic(addTimeoutEpic(refreshSearchOnMapCrsChange, 50), 1, { type: CHANGE_MAP_CRS, crs: 'EPSG:3857' }, actions => {
            expect(actions[0].type).toBe(TEST_TIMEOUT);
            expect(requested).toBe(false);
        }, () => ({ ...state, search: { markerPosition: selected } }), done);
        selected = { ...feature, featuresCrs: 'EPSG:4326', __SERVICE__: service('map') };
        store.dispatch({ type: CHANGE_MAP_CRS, crs: 'EPSG:3857' });
    });

    it('restarts a pending geometry selection if the map projection changes', done => {
        const requested = [];
        const line = { ...feature, geometry: { type: 'LineString', coordinates: [[1, 2], [2, 3]] } };
        API.Utils.setService('wfs', (text, options) => {
            requested.push(options.srsName);
            return Promise.resolve([line]);
        });
        const selected = { ...feature, __SERVICE__: { ...service('EPSG:4326'), geomService: service('map') } };
        testEpic(searchItemSelected, 3, [selectSearchItem(selected), { type: CHANGE_MAP_CRS, crs: 'EPSG:4326' }], actions => {
            expect(requested).toEqual(['EPSG:3857', 'EPSG:4326']);
            expect(actions.find(action => action.type === TEXT_SEARCH_ADD_MARKER).markerPosition.featuresCrs).toBe('EPSG:4326');
        }, state, done);
    });

    it('ignores a late refresh after the user selects another item', done => {
        const selected = { ...feature, id: 'layer.12', featuresCrs: 'EPSG:4326', __SERVICE__: service('map') };
        API.Utils.setService('wfs', () => Promise.resolve([{ ...feature, id: selected.id }]));
        testEpic(addTimeoutEpic(refreshSearchOnMapCrsChange, 50), 1, [
            { type: CHANGE_MAP_CRS, crs: 'EPSG:3857' }, selectSearchItem(feature)
        ], actions => {
            expect(actions[0].type).toBe(TEST_TIMEOUT);
        }, { ...state, search: { markerPosition: selected } }, done);
    });

    it('passes the resolved CRS through the actual WFS adapter', done => {
        mock = new MockAdapter(axios);
        mock.onAny().reply(config => {
            expect(config.params.srsName).toBe('EPSG:3857');
            expect(config.params.typeName).toBe('test:layer');
            return [200, { type: 'FeatureCollection', features: [feature] }];
        });
        const configured = service('map');
        configured.options.url = '/mock-wfs';
        testEpic(searchEpic, 3, textSearch('test', { services: [configured] }), actions => {
            expect(mock.history.get.length).toBe(1);
            expect(actions.find(a => a.type === TEXT_SEARCH_RESULTS_LOADED).results[0].featuresCrs).toBe('EPSG:3857');
        }, state, done);
    });

    it('zooms using the captured result CRS after the map CRS changes', done => {
        const searchItem = { ...feature, __SERVICE__: service('map'), __CRS__: 'EPSG:3857' };
        testEpic(searchItemSelected, 3, selectSearchItem(searchItem), actions => {
            const zoom = actions.find(a => a.type === ZOOM_TO_EXTENT);
            expect(zoom.crs).toBe('EPSG:3857');
            expect(zoom.extent).toEqual([...feature.geometry.coordinates, ...feature.geometry.coordinates]);
            expect(actions.find(a => a.type === TEXT_SEARCH_ADD_MARKER).markerPosition).toBe(searchItem);
        }, { map: { projection: 'EPSG:4326' } }, done);
    });

    it('uses the geometry service CRS and recomputes its bbox', done => {
        let requested;
        API.Utils.setService('wfs', (text, options) => {
            requested = options;
            return Promise.resolve([feature]);
        });
        const searchItem = {
            ...feature, bbox: [-1, -1, 1, 1],
            __SERVICE__: { ...service('EPSG:4326'), geomService: service('map') }
        };
        testEpic(searchItemSelected, 3, selectSearchItem(searchItem), actions => {
            const marker = actions.find(a => a.type === TEXT_SEARCH_ADD_MARKER).markerPosition;
            expect(requested.srsName).toBe('EPSG:3857');
            expect(marker.featuresCrs).toBe('EPSG:3857');
            expect(marker.bbox).toEqual([...feature.geometry.coordinates, ...feature.geometry.coordinates]);
        }, state, done);
    });

    it('cancels mixed searches and ignores late responses on projection change', done => {
        let resolve;
        const actions = [];
        API.Utils.setService('wfs', () => new Promise(r => { resolve = r; }));
        const triggerEpic = () => Rx.Observable.of(textSearch('test', { services: [service('map'), service('EPSG:4326')] }))
            .concat(Rx.Observable.timer(300).map(() => ({ type: CHANGE_MAP_CRS, crs: 'EPSG:4326' }))
                .do(() => resolve([feature])));
        testCombinedEpicStream(
            [searchEpic, refreshSearchOnMapCrsChange, triggerEpic],
            () => Rx.Observable.timer(450),
            {
                onNext: action => actions.push(action),
                onError: done,
                onComplete: () => {
                    try {
                        expect(actions.some(a => a.type === TEXT_SEARCH_RESET)).toBe(false);
                        expect(actions.some(a => a.type === TEXT_SEARCH_RESULTS_LOADED)).toBe(false);
                        done();
                    } catch (error) { done(error); }
                }
            },
            { getState: () => state }
        );
    });

    it('converts the automatic feature info point to longitude/latitude', done => {
        const searchItem = { ...feature, __CRS__: 'EPSG:3857', __SERVICE__: { ...service('map'), launchInfoPanel: 'single_layer' } };
        testEpic(getFeatureInfoOfSelectedItem, 2, addMarker(searchItem), actions => {
            const info = actions.find(a => a.type === FEATURE_INFO_CLICK);
            expect(Math.abs(info.point.latlng.lng - 1)).toBeLessThan(1e-8);
            expect(Math.abs(info.point.latlng.lat - 2)).toBeLessThan(1e-8);
        }, state, done);
    });

    ['openlayers', 'leaflet', 'cesium'].forEach(mapType => {
        it(`renders the search highlight in the correct CRS for ${mapType}`, () => {
            const polygon = {
                ...feature, __CRS__: 'EPSG:3857',
                geometry: { type: 'Polygon', coordinates: [[[0, 0], [1000, 0], [1000, 1000], [0, 0]]] }
            };
            const layer = layerSelectorWithMarkers({ maptype: { mapType }, search: { markerPosition: polygon } })[0];
            expect(layer.featuresCrs).toBe(mapType === 'openlayers' ? 'EPSG:3857' : 'EPSG:4326');
            const coordinates = layer.features[1].geometry.coordinates[0][2];
            const expected = mapType === 'openlayers' ? { x: 1000, y: 1000 } : reproject([1000, 1000], 'EPSG:3857', 'EPSG:4326');
            expect(coordinates).toEqual([expected.x, expected.y]);
            expect(polygon.geometry.coordinates[0][2]).toEqual([1000, 1000]);
        });
    });
});
