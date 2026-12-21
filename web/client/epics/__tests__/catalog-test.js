/*
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import API from '../../api/catalog';
import catalog from '../catalog';
const {
    addLayersFromCatalogsEpic,
    addLayerAndDescribeEpic,
    getMetadataRecordById,
    autoSearchEpic,
    catalogCloseEpic,
    openCatalogEpic,
    recordSearchEpic,
    updateGroupSelectedMetadataExplorerEpic,
    newCatalogServiceAdded
} = catalog(API);
import { ZOOM_TO_EXTENT } from '../../actions/map';
import {SHOW_NOTIFICATION} from '../../actions/notifications';
import {SET_CONTROL_PROPERTY, SET_CONTROL_PROPERTIES, toggleControl} from '../../actions/controls';
import {ADD_LAYER, CHANGE_LAYER_PROPERTIES, selectNode, SHOW_LAYER_METADATA} from '../../actions/layers';
import {PURGE_MAPINFO_RESULTS, HIDE_MAPINFO_MARKER} from '../../actions/mapInfo';
import {testEpic, addTimeoutEpic, TEST_TIMEOUT} from './epicTestUtils';
import {
    addLayersMapViewerUrl,
    getMetadataRecordById as initAction,
    changeText,
    textSearch,
    catalogClose,
    TEXT_SEARCH,
    RECORD_LIST_LOADED,
    RECORD_LIST_LOAD_ERROR,
    SET_LOADING,
    ADD_LAYER_AND_DESCRIBE,
    addLayerAndDescribe,
    DESCRIBE_ERROR,
    SAVING_SERVICE,
    NEW_SERVICE_STATUS,
    ADD_CATALOG_SERVICE,
    addService
} from '../../actions/catalog';
import MockAdapter from 'axios-mock-adapter';
import DESCRIBE_LAYERS from 'raw-loader!../../test-resources/wms/DescribeLayers.xml';
import axios from '../../libs/ajax';

let mockAxios;

describe('catalog Epics', () => {
    it('getMetadataRecordById', (done) => {
        testEpic(getMetadataRecordById, 2, initAction(), (actions) => {
            actions.filter( ({type}) => type === SHOW_NOTIFICATION).map(({message}) => {
                expect(Array.isArray(message)).toBe(false);
                expect(typeof message).toBe("string");
                done();
            });
        }, {
            layers: {
                selected: ["TEST"],
                flat: [{
                    id: "TEST",
                    catalogURL: "base/web/client/test-resources/csw/getRecordsResponseException.xml"
                }]
            }
        });
    });
    it('should return metadata TC211 with getMetadataRecordById (mapserver)', (done) => {

        testEpic(getMetadataRecordById, 2, initAction({
            xmlNamespaces: {
                gmd: 'http://www.isotc211.org/2005/gmd',
                srv: 'http://www.isotc211.org/2005/srv',
                gco: 'http://www.isotc211.org/2005/gco',
                gmx: 'http://www.isotc211.org/2005/gmx',
                gfc: 'http://www.isotc211.org/2005/gfc',
                gts: 'http://www.isotc211.org/2005/gts',
                gml: 'http://www.opengis.net/gml'
            },
            extractors: [{
                layersRegex: '^opendata_raw$',
                properties: {
                    title: '/gmd:MD_Metadata/gmd:identificationInfo/gmd:MD_DataIdentification/gmd:citation/gmd:CI_Citation/gmd:title/gco:CharacterString'
                }
            }]
        }), (actions) => {
            try {
                const [
                    showLayerMetadataEmptyAction,
                    showLayerMetadataResponseAction
                ] = actions;
                expect(showLayerMetadataEmptyAction.type).toBe(SHOW_LAYER_METADATA);
                expect(showLayerMetadataEmptyAction.maskLoading).toBe(true);
                expect(showLayerMetadataEmptyAction.metadataRecord).toEqual({});
                expect(showLayerMetadataResponseAction.type).toBe(SHOW_LAYER_METADATA);
                expect(showLayerMetadataResponseAction.maskLoading).toBe(false);
                expect(showLayerMetadataResponseAction.metadataRecord).toEqual({ title: 'Images brutes en open data' });
            } catch (e) {
                done(e);
            }
            done();
        }, {
            layers: {
                selected: ["opendata_raw"],
                flat: [{
                    id: "opendata_raw",
                    name: "opendata_raw",
                    type: "wms",
                    url: "base/web/client/test-resources/wms/getCapabilities-mapserver.xml"
                }]
            }
        });
    });

    it('should return metadata TC211 with getMetadataRecordById (mapproxy single)', (done) => {
        testEpic(getMetadataRecordById, 2, initAction({
            xmlNamespaces: {
                gmd: 'http://www.isotc211.org/2005/gmd',
                srv: 'http://www.isotc211.org/2005/srv',
                gco: 'http://www.isotc211.org/2005/gco',
                gmx: 'http://www.isotc211.org/2005/gmx',
                gfc: 'http://www.isotc211.org/2005/gfc',
                gts: 'http://www.isotc211.org/2005/gts',
                gml: 'http://www.opengis.net/gml'
            },
            extractors: [{
                layersRegex: '^cadastre$',
                properties: {
                    title: '/gmd:MD_Metadata/gmd:identificationInfo/gmd:MD_DataIdentification/gmd:citation/gmd:CI_Citation/gmd:title/gco:CharacterString'
                }
            }]
        }), (actions) => {
            try {
                const [
                    showLayerMetadataEmptyAction,
                    showLayerMetadataResponseAction
                ] = actions;
                expect(showLayerMetadataEmptyAction.type).toBe(SHOW_LAYER_METADATA);
                expect(showLayerMetadataEmptyAction.maskLoading).toBe(true);
                expect(showLayerMetadataEmptyAction.metadataRecord).toEqual({});
                expect(showLayerMetadataResponseAction.type).toBe(SHOW_LAYER_METADATA);
                expect(showLayerMetadataResponseAction.maskLoading).toBe(false);
                expect(showLayerMetadataResponseAction.metadataRecord).toEqual({
                    metadataUrl: 'https://ids.craig.fr/geocat/srv/api/records/3bedb35a-a9ba-4f48-8796-de127becd578',
                    title: 'Plan Cadastral Informatisé (PCI) au format vecteur - Auvergne-Rhône-Alpes - 01/2022'
                });
            } catch (e) {
                done(e);
            }
            done();
        }, {
            layers: {
                selected: ["cadastre"],
                flat: [{
                    id: "cadastre",
                    name: "cadastre",
                    type: "wms",
                    url: "base/web/client/test-resources/wms/getCapabilities-mapproxy-singlelayer.xml"
                }]
            }
        });
    });
    it('autoSearchEpic', (done) => {
        const NUM_ACTIONS = 1;
        testEpic(autoSearchEpic, NUM_ACTIONS, changeText(""), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(TEXT_SEARCH);
            expect(actions[0].options).toEqual({
                service: {
                    type: "csw",
                    url: "url",
                    filter: "test"
                },
                filters: {'filter{category.identifier.in}': ['environment']},
                sort: '-date'
            });
            done();
        }, {
            catalog: {
                delayAutoSearch: 50,
                selectedService: "cswCatalog",
                services: {
                    "cswCatalog": {
                        type: "csw",
                        url: "url",
                        filter: "test"
                    }
                },
                pageSize: 2,
                searchOptions: {
                    filters: {'filter{category.identifier.in}': ['environment']},
                    sort: '-date'
                }
            },
            layers: {
                selected: ["TEST"],
                flat: [{
                    id: "TEST",
                    catalogURL: "base/web/client/test-resources/csw/getRecordsResponseException.xml"
                }]
            }
        });
    });
    it('autoSearchEpic - wms with domain aliases', (done) => {
        const NUM_ACTIONS = 1;
        const domainAliases = ['url1', 'url2'];
        testEpic(autoSearchEpic, NUM_ACTIONS, changeText(""), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(TEXT_SEARCH);
            expect(actions[0].url).toBe("url,url1,url2");
            expect(actions[0].options).toEqual({
                service: {
                    type: "wms",
                    url: "url",
                    filter: "test",
                    domainAliases
                }
            });
            done();
        }, {
            catalog: {
                delayAutoSearch: 50,
                selectedService: "wmsCatalog",
                services: {
                    "wmsCatalog": {
                        type: "wms",
                        url: "url",
                        filter: "test",
                        domainAliases
                    }
                },
                pageSize: 2
            },
            layers: {
                selected: ["TEST"],
                flat: [{
                    id: "TEST"
                }]
            }
        });
    });
    it('openCatalogEpic', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(openCatalogEpic, NUM_ACTIONS, toggleControl("metadataexplorer", "enabled"), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(PURGE_MAPINFO_RESULTS);
            expect(actions[1].type).toBe(HIDE_MAPINFO_MARKER);
            done();
        }, { controls: { metadataexplorer: { enabled: true } }});
    });

    it('catalogCloseEpic should preserve metadataexplorer panel', (done) => {
        const NUM_ACTIONS = 3;
        testEpic(catalogCloseEpic, NUM_ACTIONS, catalogClose(), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            expect(actions[0].type).toBe(SET_CONTROL_PROPERTIES);
            expect(actions[0].control).toBe('metadataexplorer');
            expect(actions[0].properties).toEqual({
                enabled: false,
                group: null
            });
            done();
        }, {
            controls: {
                metadataexplorer: {
                    enabled: true,
                    panel: false
                }
            }
        });
    });

    it('recordSearchEpic with two layers', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(addTimeoutEpic(recordSearchEpic), NUM_ACTIONS, textSearch({
            format: "csw",
            url: "base/web/client/test-resources/csw/getRecordsResponseDC.xml",
            startPosition: 1,
            maxRecords: 1,
            text: "a",
            options: {}
        }), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case SET_LOADING:
                    expect(action.loading).toBe(true);
                    break;
                case RECORD_LIST_LOADED:
                    expect(action.result.records.length).toBe(4);
                    const [rec0, rec1, rec2, rec3] = action.result.records;
                    expect(rec0.boundingBox).toExist();
                    expect(rec0.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec0.boundingBox.extent).toEqual([45.542, 11.874, 46.026, 12.718]);
                    expect(rec1.boundingBox).toExist();
                    expect(rec1.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec1.boundingBox.extent).toEqual([12.002717999999996, 45.760718, 12.429282000000002, 46.187282]);
                    expect(rec2.boundingBox).toExist();
                    expect(rec2.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec2.boundingBox.extent).toEqual([ -4.14168, 47.93257, -4.1149, 47.959353362144 ]);
                    expect(rec3.boundingBox).toExist();
                    expect(rec3.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec3.boundingBox.extent).toEqual([ 12.56, 47.46, 13.27, 48.13 ]);
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, { });
    });
    it('recordSearchEpic preserves filters and sort in search options', (done) => {
        const NUM_ACTIONS = 2;
        const filters = {'filter{category.identifier.in}': ['environment']};
        testEpic(addTimeoutEpic(recordSearchEpic), NUM_ACTIONS, textSearch({
            format: "csw",
            url: "base/web/client/test-resources/csw/getRecordsResponseDC.xml",
            startPosition: 1,
            maxRecords: 1,
            text: "a",
            options: {filters, sort: '-date'}
        }), (actions) => {
            const recordsLoadedAction = actions.find(({type}) => type === RECORD_LIST_LOADED);
            expect(recordsLoadedAction.searchOptions.filters).toEqual(filters);
            expect(recordsLoadedAction.searchOptions.sort).toBe('-date');
            done();
        }, { });
    });
    it('recordSearchEpic with new service', (done) => {
        const NUM_ACTIONS = 7;
        const service = {type: "csw", url: "some_url"};
        testEpic(addTimeoutEpic(recordSearchEpic), NUM_ACTIONS, textSearch({
            format: "csw",
            url: "base/web/client/test-resources/csw/getRecordsResponseDC.xml",
            startPosition: 1,
            maxRecords: 1,
            text: "a",
            options: {service, isNewService: true}
        }), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case RECORD_LIST_LOADED:
                    expect(action.result.records.length).toBe(4);
                    const [rec0, rec1, rec2, rec3] = action.result.records;
                    expect(rec0.boundingBox).toExist();
                    expect(rec0.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec0.boundingBox.extent).toEqual([45.542, 11.874, 46.026, 12.718]);
                    expect(rec1.boundingBox).toExist();
                    expect(rec1.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec1.boundingBox.extent).toEqual([12.002717999999996, 45.760718, 12.429282000000002, 46.187282]);
                    expect(rec2.boundingBox).toExist();
                    expect(rec2.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec2.boundingBox.extent).toEqual([ -4.14168, 47.93257, -4.1149, 47.959353362144 ]);
                    expect(rec3.boundingBox).toExist();
                    expect(rec3.boundingBox.crs).toBe('EPSG:4326');
                    expect(rec3.boundingBox.extent).toEqual([ 12.56, 47.46, 13.27, 48.13 ]);
                    break;
                case NEW_SERVICE_STATUS:
                    expect(action.status).toBeTruthy();
                    break;
                case ADD_CATALOG_SERVICE:
                    expect(action.service).toEqual(service);
                    break;
                case SHOW_NOTIFICATION:
                    expect(action.level).toEqual('success');
                    break;
                case SAVING_SERVICE:
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, { });
    });
    it('newCatalogServiceAdded', (done) => {
        const NUM_ACTIONS = 2;
        const service = {type: "csw", url: "base/web/client/test-resources/csw/getRecordsResponseDC.xml"};
        testEpic(addTimeoutEpic(newCatalogServiceAdded), NUM_ACTIONS, addService(), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case TEXT_SEARCH:
                    expect(action.format).toBe(service.type);
                    expect(action.url).toBe(service.url);
                    expect(action.startPosition).toBe(1);
                    expect(action.maxRecords).toBe(12);
                    expect(action.text).toBe("");
                    expect(action.options).toEqual({service, isNewService: true});
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, { catalog: {
            newService: service
        } });
    });
    it('newCatalogServiceAdded preserves current search options when editing a service', (done) => {
        const NUM_ACTIONS = 2;
        const filters = {'filter{category.identifier.in}': ['environment']};
        const service = {
            type: "csw",
            url: "base/web/client/test-resources/csw/getRecordsResponseDC.xml",
            oldService: "cswCatalog"
        };
        testEpic(addTimeoutEpic(newCatalogServiceAdded), NUM_ACTIONS, addService(), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case TEXT_SEARCH:
                    expect(action.format).toBe(service.type);
                    expect(action.url).toBe(service.url);
                    expect(action.startPosition).toBe(1);
                    expect(action.maxRecords).toBe(12);
                    expect(action.text).toBe("roads");
                    expect(action.options).toEqual({service, isNewService: true, filters, sort: "-date"});
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, { catalog: {
            newService: service,
            searchOptions: {
                text: "roads",
                filters,
                sort: "-date"
            }
        } });
    });
    it('recordSearchEpic with network error', (done) => {
        const NUM_ACTIONS = 3;
        const networkErrorRecordSearchEpic = catalog({
            csw: {
                textSearch: () => Promise.reject(new Error('Network Error'))
            }
        }).recordSearchEpic;
        testEpic(addTimeoutEpic(networkErrorRecordSearchEpic), NUM_ACTIONS, textSearch({
            format: "csw",
            url: "https://unreachable.example.com/csw",
            startPosition: 1,
            maxRecords: 1,
            text: "a",
            options: {}
        }), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case SET_LOADING:
                    expect(action.loading).toBe(true);
                    break;
                case RECORD_LIST_LOAD_ERROR:
                    expect(action.error).toEqual({
                        message: 'catalog.errors.serviceUnavailable',
                        status: undefined
                    });
                    break;
                case SHOW_NOTIFICATION:
                    expect(action.level).toBe('error');
                    expect(action.message).toBe('catalog.errors.serviceUnavailable');
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, { });
    });
    it('recordSearchEpic with exception', (done) => {
        const NUM_ACTIONS = 3;
        testEpic(addTimeoutEpic(recordSearchEpic), NUM_ACTIONS, textSearch({
            format: "csw",
            url: "base/web/client/test-resources/csw/getRecordsResponseException.xml",
            startPosition: 1,
            maxRecords: 1,
            text: "a",
            options: {}
        }), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case SET_LOADING:
                    expect(action.loading).toBe(true);
                    break;
                case RECORD_LIST_LOAD_ERROR:
                    expect(action.error.message).toContain('IllegalArgumentException');
                    expect(action.error.status).toBe(undefined);
                    break;
                case SHOW_NOTIFICATION:
                    expect(action.level).toBe('error');
                    expect(action.message).toContain('IllegalArgumentException');
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, { });
    });
    it('recordSearchEpic with exception with new service', (done) => {
        const NUM_ACTIONS = 3;
        const networkErrorRecordSearchEpic = catalog({
            csw: {
                textSearch: () => Promise.reject(new Error('Network Error'))
            }
        }).recordSearchEpic;
        testEpic(addTimeoutEpic(networkErrorRecordSearchEpic), NUM_ACTIONS, textSearch({
            format: "csw",
            url: "https://unreachable.example.com/csw",
            startPosition: 1,
            maxRecords: 1,
            text: "a",
            options: {isNewService: true}
        }), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            const savingActions = actions.filter(({ type }) => type === SAVING_SERVICE);
            expect(savingActions.map(({ status }) => status)).toEqual([true, false]);
            const notificationAction = actions.find(({ type }) => type === SHOW_NOTIFICATION);
            expect(notificationAction.message).toBe('catalog.errors.serviceUnavailable');
            done();
        }, { });
    });

    it('recordSearchEpic preserves an HTTP error status', (done) => {
        const NUM_ACTIONS = 3;
        const forbiddenRecordSearchEpic = catalog({
            csw: {
                textSearch: () => Promise.reject({ response: { status: 403 } })
            }
        }).recordSearchEpic;
        testEpic(addTimeoutEpic(forbiddenRecordSearchEpic), NUM_ACTIONS, textSearch({
            format: "csw",
            url: "https://forbidden.example.com/csw",
            startPosition: 1,
            maxRecords: 1,
            text: "a",
            options: {}
        }), (actions) => {
            const loadErrorAction = actions.find(({ type }) => type === RECORD_LIST_LOAD_ERROR);
            expect(loadErrorAction.error).toEqual({
                message: 'catalog.errors.serviceUnavailable',
                status: 403
            });
            const notificationAction = actions.find(({ type }) => type === SHOW_NOTIFICATION);
            expect(notificationAction.message).toBe('catalog.errors.forbidden');
            done();
        }, { });
    });

    it('addLayersFromCatalogsEpic csw', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(addTimeoutEpic(addLayersFromCatalogsEpic, 0), NUM_ACTIONS, addLayersMapViewerUrl(["gs:us_states"], ["cswCatalog"]), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case ADD_LAYER_AND_DESCRIBE:
                    expect(action.layer.name).toBe("gs:us_states");
                    expect(action.layer.title).toBe("States of US");
                    expect(action.layer.type).toBe("wms");
                    expect(action.layer.url).toBe("https://sample.server/geoserver/wms");
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, {
            catalog: {
                delayAutoSearch: 50,
                selectedService: "cswCatalog",
                services: {
                    "cswCatalog": {
                        type: "csw",
                        url: "base/web/client/test-resources/csw/getRecordsResponse-gs-us_states.xml"
                    }
                },
                pageSize: 2
            }
        });
    });
    it('addLayersFromCatalogsEpic csw and wms both found', (done) => {
        const NUM_ACTIONS = 3;
        testEpic(addTimeoutEpic(addLayersFromCatalogsEpic, 10), NUM_ACTIONS, addLayersMapViewerUrl(["gs:us_states", "some_layer"], ["cswCatalog", "wmsCatalog"]), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case ADD_LAYER_AND_DESCRIBE:
                    if (action.layer.name === "gs:us_states") {
                        expect(action.layer.title).toBe("States of US");
                        expect(action.layer.type).toBe("wms");
                        expect(action.layer.url).toBe("https://sample.server/geoserver/wms");
                    } else {
                        expect(action.layer.name).toBe("some_layer");
                        expect(action.layer.title).toBe("some layer");
                        expect(action.layer.type).toBe("wms");
                        expect(action.layer.url).toBe("base/web/client/test-resources/wms/attribution.xml");
                    }
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, {
            catalog: {
                delayAutoSearch: 50,
                selectedService: "cswCatalog",
                services: {
                    "cswCatalog": {
                        type: "csw",
                        url: "base/web/client/test-resources/csw/getRecordsResponse-gs-us_states.xml"
                    },
                    "wmsCatalog": {
                        type: "wms",
                        url: "base/web/client/test-resources/wms/attribution.xml"
                    }
                },
                pageSize: 2
            }
        });
    });
    it('addLayersFromCatalogsEpic csw found and wms not found', (done) => {
        const NUM_ACTIONS = 3;
        testEpic(addTimeoutEpic(addLayersFromCatalogsEpic, 10), NUM_ACTIONS, addLayersMapViewerUrl(["gs:us_states", "not_found"], ["cswCatalog", "wmsCatalog"]), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case ADD_LAYER_AND_DESCRIBE:
                    expect(action.layer.name).toBe("gs:us_states");
                    expect(action.layer.title).toBe("States of US");
                    expect(action.layer.type).toBe("wms");
                    expect(action.layer.url).toBe("https://sample.server/geoserver/wms");
                    break;
                case SHOW_NOTIFICATION:
                    expect(action.message).toBe("catalog.notification.errorSearchingRecords");
                    expect(action.values).toEqual({records: "not_found"});
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, {
            catalog: {
                delayAutoSearch: 50,
                selectedService: "cswCatalog",
                services: {
                    "cswCatalog": {
                        type: "csw",
                        url: "base/web/client/test-resources/csw/getRecordsResponse-gs-us_states.xml"
                    },
                    "wmsCatalog": {
                        type: "wms",
                        url: "base/web/client/test-resources/wms/attribution.xml"
                    }
                },
                pageSize: 2
            }
        });
    });
    it('addLayersFromCatalogsEpic wmts', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(addTimeoutEpic(addLayersFromCatalogsEpic, 0), NUM_ACTIONS, addLayersMapViewerUrl(["topp:tasmania_cities_hidden"], ["cswCatalog"]), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case ADD_LAYER_AND_DESCRIBE:
                    expect(action.layer.name).toBe("topp:tasmania_cities_hidden");
                    expect(action.layer.title).toBe("tasmania_cities");
                    expect(action.layer.type).toBe("wmts");
                    expect(action.layer.url).toBe("http://sample.server/geoserver/gwc/service/wmts");
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, {
            catalog: {
                delayAutoSearch: 50,
                selectedService: "cswCatalog",
                services: {
                    "cswCatalog": {
                        type: "wmts",
                        url: "base/web/client/test-resources/wmts/GetCapabilities-1.0.0.xml"
                    }
                },
                pageSize: 2
            }
        });
    });
    it('addLayersFromCatalogsEpic wmts via object definion', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(addTimeoutEpic(addLayersFromCatalogsEpic, 0), NUM_ACTIONS, addLayersMapViewerUrl(["topp:tasmania_cities_hidden"], [{"type": "wmts", "url": "base/web/client/test-resources/wmts/GetCapabilities-1.0.0.xml"}]), (actions) => {
            expect(actions.length).toBe(NUM_ACTIONS);
            actions.map((action) => {
                switch (action.type) {
                case ADD_LAYER_AND_DESCRIBE:
                    expect(action.layer.name).toBe("topp:tasmania_cities_hidden");
                    expect(action.layer.title).toBe("tasmania_cities");
                    expect(action.layer.type).toBe("wmts");
                    expect(action.layer.url).toBe("http://sample.server/geoserver/gwc/service/wmts");
                    break;
                case TEST_TIMEOUT:
                    break;
                default:
                    expect(true).toBe(false);
                }
            });
            done();
        }, {
            catalog: {
                delayAutoSearch: 50,
                selectedService: "externalService",
                services: {
                    "externalService": {
                        type: "wmts",
                        url: "base/web/client/test-resources/wmts/GetCapabilities-1.0.0.xml"
                    }
                },
                pageSize: 2
            }
        });
    });
    it('addLayersFromCatalogsEpic wms with CQL_FILTER passed via "options"', (done) => {
        const NUM_ACTIONS = 2;
        testEpic(addTimeoutEpic(addLayersFromCatalogsEpic, 0), NUM_ACTIONS,
            addLayersMapViewerUrl(["spearfish"], ["wmsCatalog"], [{"params": {"CQL_FILTER": "NAME='test'"}}]),
            (actions) => {
                expect(actions.length).toBe(NUM_ACTIONS);
                actions.map((action) => {
                    switch (action.type) {
                    case ADD_LAYER_AND_DESCRIBE:
                        expect(action.layer.name).toBe("spearfish");
                        expect(action.layer.title).toBe("spearfish");
                        expect(action.layer.type).toBe("wms");
                        break;
                    case TEST_TIMEOUT:
                        break;
                    default:
                        expect(true).toBe(false);
                    }
                });
                done();
            }, {
                catalog: {
                    delayAutoSearch: 50,
                    selectedService: "wmsCatalog",
                    services: {
                        "wmsCatalog": {
                            type: "wms",
                            url: "base/web/client/test-resources/wms/GetCapabilities-1.1.1.xml"
                        }
                    },
                    pageSize: 2
                }
            });
    });
    it('addLayerAndDescribeEpic', (done) => {
        const layer = {
            type: 'wms',
            url: 'base/web/client/test-resources/wms/DescribeLayers.xml',
            visibility: true,
            dimensions: [],
            name: 'workspace:vector_layer',
            title: 'workspace:vector_layer',
            bbox: {"crs": "EPSG:4326", "bounds": {"minx": "-103.87791475407893", "miny": "44.37246687108142", "maxx": "-103.62278893469492", "maxy": "44.50235105543566"}},
            links: [],
            search: {
                typeName: 'workspace:configured_type',
                custom: true,
                wfsVersion: '1.1.0'
            },
            params: {
                CQL_FILTER: 'NAME=\'Test\''
            },
            allowedSRS: {
                'EPSG:3857': true,
                'EPSG:4326': true
            }
        };
        const NUM_ACTIONS = 3;
        testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
            addLayerAndDescribe(layer),
            (actions) => {
                expect(actions.length).toBe(NUM_ACTIONS);
                actions.map((action) => {
                    switch (action.type) {
                    case ADD_LAYER:
                        expect(action.layer.name).toBe("workspace:vector_layer");
                        expect(action.layer.title).toBe("workspace:vector_layer");
                        expect(action.layer.type).toBe("wms");
                        expect(action.layer.params).toEqual(layer.params);
                        break;
                    case CHANGE_LAYER_PROPERTIES:
                        expect(action.newProperties).toExist();
                        expect(action.newProperties.search).toExist();
                        expect(action.newProperties.search.url).toBe("http://some.geoserver.org:80/geoserver/wfs");
                        expect(action.newProperties.search.type).toBe("wfs");
                        expect(action.newProperties.search.typeName).toBe("workspace:configured_type");
                        expect(action.newProperties.search.custom).toBe(true);
                        expect(action.newProperties.search.wfsVersion).toBe('1.1.0');
                        break;
                    case TEST_TIMEOUT:
                        break;
                    default:
                        expect(true).toBe(false);
                    }
                });
                done();
            }, {
                catalog: {
                    delayAutoSearch: 50,
                    selectedService: "wmsCatalog",
                    services: {
                        "wmsCatalog": {
                            type: "wms",
                            url: "base/web/client/test-resources/wms/GetCapabilities-1.1.1.xml"
                        }
                    },
                    pageSize: 2
                }
            });
    });
    it('addLayerAndDescribeEpic stores the detected version of the linked WFS service', (done) => {
        const mock = new MockAdapter(axios);
        mock.onGet(/AcceptVersions/).reply(200, '<wfs:WFS_Capabilities version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0"/>');
        mock.onGet(/DescribeLayer/).reply(200, DESCRIBE_LAYERS.replace(/some\.geoserver\.org:80/g, 'detect.geoserver.org'));
        const layer = {
            type: 'wms',
            url: 'base/web/client/test-resources/wms/DescribeLayers.xml',
            visibility: true,
            name: 'workspace:vector_layer',
            title: 'workspace:vector_layer'
        };
        testEpic(addLayerAndDescribeEpic, 2, addLayerAndDescribe(layer), (actions) => {
            mock.restore();
            expect(actions.map(({ type }) => type).sort()).toEqual([ADD_LAYER, CHANGE_LAYER_PROPERTIES].sort());
            const { newProperties } = actions.find(({ type }) => type === CHANGE_LAYER_PROPERTIES);
            expect(newProperties.search).toEqual({
                url: 'http://detect.geoserver.org/geoserver/wfs',
                type: 'wfs',
                typeName: 'workspace:vector_layer',
                wfsVersion: '2.0.0'
            });
        }, { catalog: {} }, done);
    });
    it('addLayerAndDescribeEpic for wms layer with remoteTileGrids = true', (done) => {
        const layer = {
            type: 'wms',
            url: 'base/web/client/test-resources/wms/DescribeLayers.xml',
            visibility: true,
            dimensions: [],
            name: 'workspace:vector_layer',
            title: 'workspace:vector_layer',
            bbox: {"crs": "EPSG:4326", "bounds": {"minx": "-103.87791475407893", "miny": "44.37246687108142", "maxx": "-103.62278893469492", "maxy": "44.50235105543566"}},
            links: [],
            params: {
                CQL_FILTER: 'NAME=\'Test\''
            },
            allowedSRS: {
                'EPSG:3857': true,
                'EPSG:4326': true
            },
            remoteTileGrids: true
        };
        const NUM_ACTIONS = 3;
        testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
            addLayerAndDescribe(layer),
            (actions) => {
                expect(actions.length).toBe(NUM_ACTIONS);
                actions.map((action) => {
                    switch (action.type) {
                    case ADD_LAYER:
                        expect(action.layer.name).toBe("workspace:vector_layer");
                        expect(action.layer.title).toBe("workspace:vector_layer");
                        expect(action.layer.type).toBe("wms");
                        expect(action.layer.params).toEqual(layer.params);
                        break;
                    case CHANGE_LAYER_PROPERTIES:
                        expect(action.newProperties).toExist();
                        expect(action.newProperties.search).toExist();
                        expect(action.newProperties.search.url).toBe("http://some.geoserver.org:80/geoserver/wfs");
                        expect(action.newProperties.search.type).toBe("wfs");
                        expect(action.newProperties.search.typeName).toBe("workspace:vector_layer");
                        expect(action.newProperties.tileGridStrategy).toEqual('custom');
                        expect(action.newProperties.tileGrids).toExist();
                        break;
                    case TEST_TIMEOUT:
                        break;
                    default:
                        expect(true).toBe(false);
                    }
                });
                done();
            }, {
                catalog: {
                    delayAutoSearch: 50,
                    selectedService: "wmsCatalog",
                    services: {
                        "wmsCatalog": {
                            type: "wms",
                            url: "base/web/client/test-resources/wms/GetCapabilities-1.1.1.xml"
                        }
                    },
                    pageSize: 2
                }
            });
    });
    it('addLayerAndDescribeEpic multiple urls', (done) => {
        const layer = {
            type: 'wms',
            url: ['base/web/client/test-resources/wms/DescribeLayers.xml', 'base/web/client/test-resources/wms/DescribeLayers.xml'],
            visibility: true,
            dimensions: [],
            name: 'workspace:vector_layer',
            title: 'workspace:vector_layer',
            bbox: {"crs": "EPSG:4326", "bounds": {"minx": "-103.87791475407893", "miny": "44.37246687108142", "maxx": "-103.62278893469492", "maxy": "44.50235105543566"}},
            links: [],
            params: {
                CQL_FILTER: 'NAME=\'Test\''
            },
            allowedSRS: {
                'EPSG:3857': true,
                'EPSG:4326': true
            }
        };
        const NUM_ACTIONS = 3;
        testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
            addLayerAndDescribe(layer),
            (actions) => {
                expect(actions.length).toBe(NUM_ACTIONS);
                actions.map((action) => {
                    switch (action.type) {
                    case ADD_LAYER:
                        expect(action.layer.name).toBe("workspace:vector_layer");
                        expect(action.layer.title).toBe("workspace:vector_layer");
                        expect(action.layer.type).toBe("wms");
                        expect(action.layer.params).toEqual(layer.params);
                        expect(action.layer.url).toEqual(layer.url);
                        break;
                    case CHANGE_LAYER_PROPERTIES:
                        expect(action.newProperties).toExist();
                        expect(action.newProperties.search).toExist();
                        expect(action.newProperties.search.url).toBe("http://some.geoserver.org:80/geoserver/wfs");
                        expect(action.newProperties.search.type).toBe("wfs");
                        break;
                    case TEST_TIMEOUT:
                        break;
                    default:
                        expect(true).toBe(false);
                    }
                });
                done();
            }, {
                catalog: {
                    delayAutoSearch: 50,
                    selectedService: "wmsCatalog",
                    services: {
                        "wmsCatalog": {
                            type: "wms",
                            url: "base/web/client/test-resources/wms/GetCapabilities-1.1.1.xml"
                        }
                    },
                    pageSize: 2
                }
            });
    });
    it('addLayerAndDescribeEpic with no describe layer', (done) => {
        const layer = {
            type: 'wms',
            url: 'base/web/client/test-resources/wms/DescribeMissing.xml',
            visibility: true,
            dimensions: [],
            name: 'workspace:vector_layer',
            title: 'workspace:vector_layer',
            bbox: {"crs": "EPSG:4326", "bounds": {"minx": "-103.87791475407893", "miny": "44.37246687108142", "maxx": "-103.62278893469492", "maxy": "44.50235105543566"}},
            links: [],
            params: {
                CQL_FILTER: 'NAME=\'Test\''
            },
            allowedSRS: {
                'EPSG:3857': true,
                'EPSG:4326': true
            }
        };
        const NUM_ACTIONS = 3;
        testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
            addLayerAndDescribe(layer),
            (actions) => {
                expect(actions.length).toBe(NUM_ACTIONS);
                actions.map((action) => {
                    switch (action.type) {
                    case ADD_LAYER:
                        expect(action.layer.name).toBe("workspace:vector_layer");
                        expect(action.layer.title).toBe("workspace:vector_layer");
                        expect(action.layer.type).toBe("wms");
                        expect(action.layer.params).toEqual(layer.params);
                        expect(action.layer.url).toEqual(layer.url);
                        break;
                    case DESCRIBE_ERROR:
                        expect(action.layer).toExist();
                        expect(action.error).toExist();
                        break;
                    case TEST_TIMEOUT:
                        break;
                    default:
                        expect(true).toBe(false);
                    }
                });
                done();
            }, {
                catalog: {
                    delayAutoSearch: 50,
                    selectedService: "wmsCatalog",
                    services: {
                        "wmsCatalog": {
                            type: "wms",
                            url: "base/web/client/test-resources/wms/GetCapabilities-1.1.1.xml"
                        }
                    },
                    pageSize: 2
                }
            });
    });

    it('updateGroupSelectedMetadataExplorerEpic allows clicking on group to set destination to current group', done => {
        const state = {
            layers: {
                settings: {
                    expanded: true,
                    node: 'layerId',
                    nodeType: 'group'
                },
                groups: [{
                    id: 'layerId',
                    name: 'layerName'
                }],
                selected: ['layerId']
            },
            controls: {
                toolbar: {
                    active: 'metadataexplorer'
                },
                metadataexplorer: {
                    enabled: true,
                    group: 'layerId'
                }
            }
        };
        const id = state.layers.groups[0].id;
        const nodeType = state.layers.settings.nodeType;

        testEpic(updateGroupSelectedMetadataExplorerEpic, 1, selectNode(id, nodeType), actions => {
            try {
                expect(actions.length).toBe(1);
                expect(actions[0].type).toBe(SET_CONTROL_PROPERTY);
                expect(actions[0].control).toBe('metadataexplorer');
                expect(actions[0].property).toEqual('group');
            } catch (error) {
                done(error);
            }
        }, state, done);
    });

    describe('addLayersFromCatalogsEpic 3d tiles', () => {

        beforeEach(done => {
            mockAxios = new MockAdapter(axios);
            setTimeout(done);
        });

        afterEach(done => {
            mockAxios.restore();
            setTimeout(done);
        });
        it('should add layer with title', (done) => {
            const NUM_ACTIONS = 1;
            const tileset = {
                "asset": {
                    "version": "1.0"
                },
                "properties": {
                    "Height": {
                        "minimum": 0,
                        "maximum": 7
                    }
                },
                "geometricError": 70,
                "root": {
                    "refine": "ADD",
                    "boundingVolume": {
                        "region": [
                            -1.3197004795898053,
                            0.6988582109,
                            -1.3196595204101946,
                            0.6988897891,
                            0,
                            20
                        ]
                    },
                    "geometricError": 0,
                    "content": {
                        "uri": "model.b3dm"
                    }
                }
            };
            mockAxios.onGet(/tileset\.json/).reply(() => ([ 200, tileset ]));
            testEpic(
                addLayersFromCatalogsEpic,
                NUM_ACTIONS,
                addLayersMapViewerUrl(["Title"], [{ url: 'https://server.org/name/tileset.json', type: '3dtiles' }]),
                (actions) => {
                    try {
                        const [
                            addLayerAndDescribeAction
                        ] = actions;
                        expect(addLayerAndDescribeAction.type).toBe(ADD_LAYER_AND_DESCRIBE);
                        expect(addLayerAndDescribeAction.layer).toBeTruthy();
                        expect(addLayerAndDescribeAction.layer.type).toBe("3dtiles");
                        expect(addLayerAndDescribeAction.layer.url).toBe("https://server.org/name/tileset.json");
                        expect(addLayerAndDescribeAction.layer.title).toBe("Title");
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });
        it('should add layer with catalog id', (done) => {
            const NUM_ACTIONS = 1;
            const tileset = {
                "asset": {
                    "version": "1.0"
                },
                "properties": {
                    "Height": {
                        "minimum": 0,
                        "maximum": 7
                    }
                },
                "geometricError": 70,
                "root": {
                    "refine": "ADD",
                    "boundingVolume": {
                        "region": [
                            -1.3197004795898053,
                            0.6988582109,
                            -1.3196595204101946,
                            0.6988897891,
                            0,
                            20
                        ]
                    },
                    "geometricError": 0,
                    "content": {
                        "uri": "model.b3dm"
                    }
                }
            };
            mockAxios.onGet(/tileset\.json/).reply(() => ([ 200, tileset ]));
            testEpic(
                addLayersFromCatalogsEpic,
                NUM_ACTIONS,
                addLayersMapViewerUrl(["name"], ["3dTilesCatalog"]),
                (actions) => {
                    try {
                        const [
                            addLayerAndDescribeAction
                        ] = actions;
                        expect(addLayerAndDescribeAction.type).toBe(ADD_LAYER_AND_DESCRIBE);
                        expect(addLayerAndDescribeAction.layer).toBeTruthy();
                        expect(addLayerAndDescribeAction.layer.type).toBe("3dtiles");
                        expect(addLayerAndDescribeAction.layer.url).toBe("https://server.org/name/tileset.json");
                        expect(addLayerAndDescribeAction.layer.title).toBe("name");
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {
                    catalog: {
                        selectedService: "3dTilesCatalog",
                        services: {
                            "3dTilesCatalog": {
                                url: 'https://server.org/name/tileset.json',
                                type: '3dtiles'
                            }
                        }
                    }
                });
        });
    });

    describe('addLayerAndDescribeEpic wfs and arcgis layers', () => {

        beforeEach(done => {
            mockAxios = new MockAdapter(axios);
            setTimeout(done);
        });

        afterEach(done => {
            mockAxios.restore();
            setTimeout(done);
        });

        it('wfs layer polygon', (done) => {
            const layer = {
                type: 'wfs',
                url: '/geoserver/wfs',
                visibility: true,
                name: 'workspace:vector_layer',
                title: 'workspace:vector_layer',
                search: { wfsVersion: '2.0.0' },
                bbox: {"crs": "EPSG:4326", "bounds": {"minx": "-103.87791475407893", "miny": "44.37246687108142", "maxx": "-103.62278893469492", "maxy": "44.50235105543566"}}
            };
            let requestUrl;
            mockAxios.onGet().reply(({ url }) => {
                requestUrl = url;
                return [ 200, {
                    "elementFormDefault": "qualified",
                    "targetNamespace": "/geoserver/geoserver",
                    "targetPrefix": "gs",
                    "featureTypes": [
                        {
                            "typeName": "workspace:vector_layer",
                            "properties": [
                                {
                                    "name": "the_geom",
                                    "maxOccurs": 1,
                                    "minOccurs": 0,
                                    "nillable": true,
                                    "type": "gml:MultiPolygon",
                                    "localType": "MultiPolygon"
                                }
                            ]
                        }
                    ]
                } ];
            });
            const NUM_ACTIONS = 3;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    expect(requestUrl).toContain('version=2.0.0');
                    expect(requestUrl).toContain('typeNames=workspace%3Avector_layer');
                    expect(actions.length).toBe(NUM_ACTIONS);
                    actions.map((action) => {
                        switch (action.type) {
                        case ADD_LAYER:
                            expect(action.layer.name).toBe("workspace:vector_layer");
                            expect(action.layer.title).toBe("workspace:vector_layer");
                            expect(action.layer.type).toBe("wfs");
                            expect(action.layer.url).toEqual(layer.url);
                            break;
                        case CHANGE_LAYER_PROPERTIES:
                            expect(action.newProperties.style).toBeTruthy();
                            expect(action.newProperties.style.body.rules.length).toBe(1);
                            expect(action.newProperties.style.body.rules[0].symbolizers.length).toBe(1);
                            expect(action.newProperties.style.body.rules[0].symbolizers[0].kind).toBe('Fill');
                            break;
                        case TEST_TIMEOUT:
                            break;
                        default:
                            expect(true).toBe(false);
                        }
                    });
                    done();
                }, {});
        });
        it('wfs layer line', (done) => {
            const layer = {
                type: 'wfs',
                url: '/geoserver/wfs',
                visibility: true,
                name: 'workspace:vector_layer',
                title: 'workspace:vector_layer',
                bbox: {"crs": "EPSG:4326", "bounds": {"minx": "-103.87791475407893", "miny": "44.37246687108142", "maxx": "-103.62278893469492", "maxy": "44.50235105543566"}}
            };
            mockAxios.onGet().reply(() => ([ 200, {
                "elementFormDefault": "qualified",
                "targetNamespace": "/geoserver/geoserver",
                "targetPrefix": "gs",
                "featureTypes": [
                    {
                        "typeName": "workspace:vector_layer",
                        "properties": [
                            {
                                "name": "the_geom",
                                "maxOccurs": 1,
                                "minOccurs": 0,
                                "nillable": true,
                                "type": "gml:LineString",
                                "localType": "LineString"
                            }
                        ]
                    }
                ]
            } ]));
            const NUM_ACTIONS = 3;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    expect(actions.length).toBe(NUM_ACTIONS);
                    actions.map((action) => {
                        switch (action.type) {
                        case ADD_LAYER:
                            expect(action.layer.name).toBe("workspace:vector_layer");
                            expect(action.layer.title).toBe("workspace:vector_layer");
                            expect(action.layer.type).toBe("wfs");
                            expect(action.layer.url).toEqual(layer.url);
                            break;
                        case CHANGE_LAYER_PROPERTIES:
                            expect(action.newProperties.style).toBeTruthy();
                            expect(action.newProperties.style.body.rules.length).toBe(1);
                            expect(action.newProperties.style.body.rules[0].symbolizers.length).toBe(1);
                            expect(action.newProperties.style.body.rules[0].symbolizers[0].kind).toBe('Line');
                            break;
                        case TEST_TIMEOUT:
                            break;
                        default:
                            expect(true).toBe(false);
                        }
                    });
                    done();
                }, {});
        });
        it('wfs layer point', (done) => {
            const layer = {
                type: 'wfs',
                url: '/geoserver/wfs',
                visibility: true,
                name: 'workspace:vector_layer',
                title: 'workspace:vector_layer',
                bbox: {"crs": "EPSG:4326", "bounds": {"minx": "-103.87791475407893", "miny": "44.37246687108142", "maxx": "-103.62278893469492", "maxy": "44.50235105543566"}}
            };
            mockAxios.onGet().reply(() => ([ 200, {
                "elementFormDefault": "qualified",
                "targetNamespace": "/geoserver/geoserver",
                "targetPrefix": "gs",
                "featureTypes": [
                    {
                        "typeName": "workspace:vector_layer",
                        "properties": [
                            {
                                "name": "the_geom",
                                "maxOccurs": 1,
                                "minOccurs": 0,
                                "nillable": true,
                                "type": "gml:Point",
                                "localType": "Point"
                            }
                        ]
                    }
                ]
            } ]));
            const NUM_ACTIONS = 3;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    expect(actions.length).toBe(NUM_ACTIONS);
                    actions.map((action) => {
                        switch (action.type) {
                        case ADD_LAYER:
                            expect(action.layer.name).toBe("workspace:vector_layer");
                            expect(action.layer.title).toBe("workspace:vector_layer");
                            expect(action.layer.type).toBe("wfs");
                            expect(action.layer.url).toEqual(layer.url);
                            break;
                        case CHANGE_LAYER_PROPERTIES:
                            expect(action.newProperties.style).toBeTruthy();
                            expect(action.newProperties.style.body.rules.length).toBe(1);
                            expect(action.newProperties.style.body.rules[0].symbolizers.length).toBe(1);
                            expect(action.newProperties.style.body.rules[0].symbolizers[0].kind).toBe('Mark');
                            break;
                        case TEST_TIMEOUT:
                            break;
                        default:
                            expect(true).toBe(false);
                        }
                    });
                    done();
                }, {});
        });

        it('should send request with arcgis layer with name and options layers', (done) => {
            const layer = {
                type: 'arcgis',
                url: '/arcgis/rest/services/Map/MapServer',
                title: 'Map',
                description: 'MapServer',
                visibility: true,
                name: '1'
            };
            mockAxios.onGet().reply(() => ([200, {
                extent: {
                    xmin: -119.97727829597589,
                    ymin: 34.75019112370114,
                    xmax: -119.10884666994308,
                    ymax: 35.69641644201112,
                    spatialReference: {
                        wkid: 4326,
                        latestWkid: 4326
                    }
                }
            }]));
            const NUM_ACTIONS = 2;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    try {
                        expect(actions.map(action => action.type)).toEqual([
                            ADD_LAYER,
                            ZOOM_TO_EXTENT
                        ]);
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });

        it('should send request with arcgis layer without name and options layers', (done) => {
            const layer = {
                type: 'arcgis',
                url: '/arcgis/rest/services/Map/MapServer',
                title: 'Map',
                description: 'MapServer',
                visibility: true
            };
            mockAxios.onGet().reply(() => ([200, {
                layers: [],
                currentVersion: 10.91,
                serviceDescription: 'Description',
                capabilities: 'Map,Query,Data',
                supportedImageFormatTypes: 'PNG32,PNG24,PNG,JPG,DIB,TIFF,EMF,PS,PDF,GIF,SVG,SVGZ,BMP',
                fullExtent: {
                    xmin: -119.97727829597589,
                    ymin: 34.75019112370114,
                    xmax: -119.10884666994308,
                    ymax: 35.69641644201112,
                    spatialReference: {
                        wkid: 4326,
                        latestWkid: 4326
                    }
                }
            }]));
            const NUM_ACTIONS = 2;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    try {
                        expect(actions.map(action => action.type)).toEqual([
                            ADD_LAYER,
                            ZOOM_TO_EXTENT
                        ]);
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });

        it('should not send request with arcgis layer without name and options layers', (done) => {
            const layer = {
                type: 'arcgis',
                url: '/arcgis/rest/services/Map/MapServer',
                title: 'Map',
                description: 'MapServer',
                visibility: true,
                options: {
                    layers: [{ id: 1 }]
                }
            };
            const NUM_ACTIONS = 1;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    try {
                        expect(actions.map(action => action.type)).toEqual([
                            ADD_LAYER
                        ]);
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });
        it('flatgeobuf layer with concrete header geometryType (MultiPolygon) yields a Fill style', (done) => {
            const layer = {
                type: 'flatgeobuf',
                url: '/path/to/data.fgb',
                visibility: true,
                name: 'countries',
                title: 'countries',
                metadata: { geometryType: 6 } // MultiPolygon
            };
            const NUM_ACTIONS = 3;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    try {
                        expect(actions.length).toBe(NUM_ACTIONS);
                        const changeProps = actions.find(a => a.type === CHANGE_LAYER_PROPERTIES);
                        expect(changeProps).toBeTruthy();
                        expect(changeProps.newProperties.style).toBeTruthy();
                        expect(changeProps.newProperties.style.body.rules.length).toBe(1);
                        expect(changeProps.newProperties.style.body.rules[0].symbolizers[0].kind).toBe('Fill');
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });
        it('flatgeobuf layer with concrete header geometryType (Point) yields a Mark style', (done) => {
            const layer = {
                type: 'flatgeobuf',
                url: '/path/to/data.fgb',
                visibility: true,
                name: 'cities',
                title: 'cities',
                metadata: { geometryType: 1 } // Point
            };
            const NUM_ACTIONS = 3;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    try {
                        const changeProps = actions.find(a => a.type === CHANGE_LAYER_PROPERTIES);
                        expect(changeProps).toBeTruthy();
                        expect(changeProps.newProperties.style.body.rules[0].symbolizers[0].kind).toBe('Mark');
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });
        it('flatgeobuf layer with Unknown header sniffs the first feature and stamps a default style', (done) => {
            // The fixture's binary header is Polygon (id 3); we lie in
            // layer.metadata that the header is Unknown (0) to force the
            // epic into the sniff path. The sniff opens the FGB stream,
            // reads the first feature's geometry.type, and the resulting
            // CHANGE_LAYER_PROPERTIES carries a Fill default style.
            const layer = {
                type: 'flatgeobuf',
                url: 'base/web/client/test-resources/flatgeobuf/UScounties_subset.fgb',
                visibility: true,
                name: 'us-counties',
                title: 'us-counties',
                metadata: { geometryType: 0 }
            };
            // Wait for the two real actions; addTimeoutEpic with a generous
            // safety net so we fail fast if the sniff hangs or fails.
            const NUM_ACTIONS = 2;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 10000), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    try {
                        expect(actions.find(a => a.type === ADD_LAYER)).toBeTruthy();
                        const changeProps = actions.find(a => a.type === CHANGE_LAYER_PROPERTIES);
                        expect(changeProps).toBeTruthy();
                        expect(changeProps.newProperties.style.body.rules[0].symbolizers[0].kind).toBe('Fill');
                    } catch (e) {
                        done(e);
                        return;
                    }
                    done();
                }, {});
        }).timeout(15000);
        it('should dispatch ADD_LAYER then CHANGE_LAYER_PROPERTIES with default style for arcgis-feature', (done) => {
            const layer = {
                type: 'arcgis-feature',
                url: '/arcgis/rest/services/Test/FeatureServer',
                title: 'Test FeatureServer',
                name: '0',
                geometryType: 'MultiPolygon',
                visibility: true
            };
            const NUM_ACTIONS = 2;
            testEpic(addTimeoutEpic(addLayerAndDescribeEpic, 0), NUM_ACTIONS,
                addLayerAndDescribe(layer),
                (actions) => {
                    try {
                        expect(actions[0].type).toBe(ADD_LAYER);
                        expect(actions[1].type).toBe(CHANGE_LAYER_PROPERTIES);
                        expect(actions[1].newProperties.style).toBeTruthy();
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });
    });
    describe('addLayersFromCatalogsEpic geojson', () => {
        it('loads and saves a GeoJSON catalog using the configured title', (done) => {
            const service = {
                type: 'geojson',
                title: 'GeoJSON source',
                url: 'base/web/client/test-resources/geojson/example.geojson'
            };
            testEpic(recordSearchEpic, 6, textSearch({
                format: service.type,
                url: service.url,
                text: '',
                options: { service, isNewService: true }
            }), actions => {
                expect(actions.find(action => action.type === ADD_CATALOG_SERVICE).service).toEqual(service);
                expect(actions.find(action => action.type === RECORD_LIST_LOADED).result.records[0].title).toBe(service.title);
            }, {}, done);
        });

        it('rejects a source returning non-GeoJSON data without saving it', (done) => {
            testEpic(recordSearchEpic, 3, textSearch({
                format: 'geojson',
                url: 'base/web/client/translations/data.en-US.json',
                options: { isNewService: true }
            }), actions => {
                expect(actions.some(action => action.type === ADD_CATALOG_SERVICE)).toBe(false);
                expect(actions.find(action => action.type === SHOW_NOTIFICATION).message).toBe('catalog.notification.invalidGeoJSON');
                expect(actions[2]).toEqual({ type: SAVING_SERVICE, status: false });
            }, {}, done);
        });

        it('should add layer with title from geojson', (done) => {
            const NUM_ACTIONS = 1;
            testEpic(
                addLayersFromCatalogsEpic,
                NUM_ACTIONS,
                addLayersMapViewerUrl(["Title"], [{ url: 'base/web/client/test-resources/geojson/example.geojson', type: 'GEOJSON' }]),
                (actions) => {
                    try {
                        const [
                            addLayerAndDescribeAction
                        ] = actions;
                        expect(addLayerAndDescribeAction.type).toBe(ADD_LAYER_AND_DESCRIBE);
                        expect(addLayerAndDescribeAction.layer).toBeTruthy();
                        expect(addLayerAndDescribeAction.layer.bbox.crs).toBe("EPSG:4326");
                        expect(addLayerAndDescribeAction.layer.type).toBe("vector");
                        expect(addLayerAndDescribeAction.layer.title).toBe("Title");
                    } catch (e) {
                        done(e);
                    }
                    done();
                }, {});
        });
    });

});
