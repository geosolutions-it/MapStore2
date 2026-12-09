/**
 * Copyright 2015-2016, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';

import expect from 'expect';

import {
    getAvailableInfoFormat,
    getAvailableInfoFormatLabels,
    getAvailableInfoFormatValues,
    getDefaultInfoFormatValue,
    buildIdentifyRequest,
    buildIdentifyRequestPlan,
    getValidator,
    getViewer,
    setViewer,
    getLabelFromValue,
    getDefaultInfoFormatValueFromLayer,
    getLayerFeatureInfo,
    getLayerFeatureInfoViews,
    isLayerFeatureInfoDisabled,
    getMarkerLayer,
    defaultQueryableFilter,
    filterRequestParams,
    getInfoViewModes,
    getDefaultInfoViewMode,
    isDataFormat
} from '../MapInfoUtils';

import { createBBox, reprojectGeoJson } from '../CoordinatesUtils';
import pointOnSurface from 'turf-point-on-surface';

class App extends React.Component {
    render() {
        return (<div></div>);
    }
}

describe('MapInfoUtils', () => {
    it('places projected marker pins using geographic geometry while retaining the original highlight', () => {
        const feature = {
            type: 'Feature', properties: {},
            geometry: { type: 'Polygon', coordinates: [[[0, 0], [2000000, 0], [2000000, 3000000], [0, 0]]] }
        };
        const expectedPin = reprojectGeoJson(pointOnSurface(reprojectGeoJson(feature, 'EPSG:3857', 'EPSG:4326')), 'EPSG:4326', 'EPSG:3857');
        const layer = getMarkerLayer('GeoCoder', feature, 'marker', { featuresCrs: 'EPSG:3857' });
        expect(layer.features[0].geometry.coordinates).toEqual(expectedPin.geometry.coordinates);
        expect(layer.features[1]).toBe(feature);
        expect(feature.geometry.coordinates[0][2]).toEqual([2000000, 3000000]);
    });

    it('getInfoViewModes', () => {
        let testData = {
            "TEXT": "TEXT",
            "PROPERTIES": "PROPERTIES",
            "HTML": "HTML",
            "TEMPLATE": "TEMPLATE",
            "EXTERNAL_DATA": "EXTERNAL_DATA"
        };
        let results = getInfoViewModes();
        expect(results).toExist();
        expect(Object.keys(results).length).toBe(Object.keys(testData).length);

        let testKeys = Object.keys(testData);
        expect(Object.keys(results).reduce((prev, key) => {
            return prev
                && testKeys.indexOf(key) !== -1
                && results[key] === testData[key];
        }, true)).toBe(true);
    });

    it('getDefaultInfoViewMode', () => {
        let testViews = {
            "TEXT": "TEXT",
            "PROPERTIES": "PROPERTIES",
            "HTML": "HTML",
            "TEMPLATE": "TEMPLATE"
        };
        let testInfoFormats = {
            "TEXT": 'text/plain',
            "HTML": 'text/html',
            "JSON": 'application/json',
            "GEOJSON": 'application/geo+json'
        };

        let textPlainResult = getDefaultInfoViewMode(testInfoFormats.TEXT);
        expect(textPlainResult).toExist();
        expect(textPlainResult).toBe(testViews.TEXT);

        let htmlResult = getDefaultInfoViewMode(testInfoFormats.HTML);
        expect(htmlResult).toExist();
        expect(htmlResult).toBe(testViews.HTML);

        let jsonResult = getDefaultInfoViewMode(testInfoFormats.JSON);
        expect(jsonResult).toExist();
        expect(jsonResult).toBe(testViews.PROPERTIES);

        let geoJsonResult = getDefaultInfoViewMode(testInfoFormats.GEOJSON);
        expect(geoJsonResult).toExist();
        expect(geoJsonResult).toBe(testViews.PROPERTIES);
    });

    it('getAvailableInfoFormat', () => {
        let testData = {
            "TEXT": "text/plain",
            "HTML": "text/html",
            "JSON": "application/json",
            "GEOJSON": "application/geo+json"
        };
        let results = getAvailableInfoFormat();
        expect(results).toExist();
        expect(Object.keys(results).length).toBe(Object.keys(testData).length);

        let testKeys = Object.keys(testData);
        expect(Object.keys(results).reduce((prev, key) => {
            return prev
                && testKeys.indexOf(key) !== -1
                && results[key] === testData[key];
        }, true)).toBe(true);
    });

    it('getAvailableInfoFormatLabels', () => {
        let testData = ['TEXT', 'HTML', 'JSON', 'GEOJSON'];
        let results = getAvailableInfoFormatLabels();
        expect(results).toExist();
        expect(results.length).toBe(4);

        expect(results.reduce((prev, label) => {
            return prev && testData.indexOf(label) !== -1;
        }, true)).toBe(true);
    });

    it('getAvailableInfoFormatValues', () => {
        let testData = ['text/plain', 'text/html', 'application/json', 'application/geo+json'];
        let results = getAvailableInfoFormatValues();
        expect(results).toExist();
        expect(results.length).toBe(4);

        expect(results.reduce((prev, value) => {
            return prev && testData.indexOf(value) !== -1;
        }, true)).toBe(true);
    });

    it('isDataFormat', () => {
        let jsonMimeType = 'application/json';
        let geoJsonMimeType = 'application/geo+json';
        let otherMimeType = 'test';

        let infoJsonTrue = isDataFormat({ info_format: jsonMimeType });
        expect(infoJsonTrue).toExist();
        expect(infoJsonTrue).toBe(true);

        let infoGeoJsonTrue = isDataFormat({ info_format: geoJsonMimeType });
        expect(infoGeoJsonTrue).toExist();
        expect(infoGeoJsonTrue).toBe(true);

        let outputGeoJsonTrue = isDataFormat({ outputFormat: geoJsonMimeType });
        expect(outputGeoJsonTrue).toExist();
        expect(outputGeoJsonTrue).toBe(true);

        let outputJsonTrue = isDataFormat({ outputFormat: jsonMimeType });
        expect(outputJsonTrue).toExist();
        expect(outputJsonTrue).toBe(true);

        let notDataType = isDataFormat({ info_format: otherMimeType });
        expect(notDataType).toBe(false);
    });

    it('getDefaultInfoFormatValue', () => {
        let results = getDefaultInfoFormatValue();
        expect(results).toExist();
        expect(results).toBe('text/plain');
    });

    it('it should returns a bbox', () => {
        let results = createBBox(-10, 10, -10, 10);
        expect(results).toExist();
        expect(results.maxx).toBe(-10);
    });
    it('buildIdentifyRequest should honour queryLayers', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 0,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "wms",
            queryLayers: ["sublayer1", "sublayer2"],
            name: "layer",
            url: "http://localhost"
        };
        let req1 = buildIdentifyRequest(layer1, props);
        expect(req1.request).toExist();
        expect(req1.request.query_layers).toEqual("sublayer1,sublayer2");

        let layer2 = {
            type: "wms",
            name: "layer",
            url: "http://localhost"
        };
        let req2 = buildIdentifyRequest(layer2, props);
        expect(req2.request).toExist();
        expect(req2.request.query_layers).toEqual("layer");

        let layer3 = {
            type: "wms",
            name: "layer",
            queryLayers: [],
            url: "http://localhost"
        };
        let req3 = buildIdentifyRequest(layer3, props);
        expect(req3.request).toExist();
        expect(req3.request.query_layers).toEqual("");
    });

    it('buildIdentifyRequest works for wms layer', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 0,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "wms",
            queryLayers: ["sublayer1", "sublayer2"],
            name: "layer",
            url: "http://localhost"
        };
        let req1 = buildIdentifyRequest(layer1, props);
        expect(req1.request).toExist();
        expect(req1.request.service).toBe('WMS');
    });

    it('buildIdentifyRequest works for wms layer with config featureInfo info_format', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 0,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "wms",
            queryLayers: ["sublayer1", "sublayer2"],
            name: "layer",
            url: "http://localhost",
            featureInfo: {
                format: "HTML"
            }
        };
        let req1 = buildIdentifyRequest(layer1, props);
        expect(req1.request).toExist();
        expect(req1.request.service).toBe('WMS');
        expect(req1.request.info_format).toBe('text/html');
    });

    it('buildIdentifyRequest works for wms layer with config featureInfo viewer', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 0,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "wms",
            queryLayers: ["sublayer1", "sublayer2"],
            name: "layer",
            url: "http://localhost",
            featureInfo: {
                format: "PROPERTIES",
                viewer: {
                    type: 'customViewer'
                }
            }
        };
        let req1 = buildIdentifyRequest(layer1, props);
        expect(req1.request).toExist();
        expect(req1.request.service).toBe('WMS');
        expect(req1.request.info_format).toBe('application/json');
        expect(req1.metadata.viewer.type).toBe('customViewer');
    });

    it('buildIdentifyRequestPlan supports a legacy single featureInfo format', () => {
        const {views, requests} = buildIdentifyRequestPlan({
            type: 'wms',
            name: 'layer',
            url: 'http://localhost',
            featureInfo: {format: 'TEXT'}
        }, {
            map: {zoom: 0, projection: 'EPSG:4326'},
            point: {latlng: {lat: 0, lng: 0}}
        });

        expect(views).toEqual([{id: 'default', type: 'TEXT'}]);
        expect(requests.length).toBe(1);
        expect(requests[0].viewIds).toEqual(['default']);
        expect(requests[0].request.info_format).toBe('text/plain');
    });

    it('buildIdentifyRequestPlan deduplicates requests shared by configured views', () => {
        const {requests} = buildIdentifyRequestPlan({
            type: 'wms',
            name: 'layer',
            url: 'http://localhost',
            featureInfo: {
                views: [
                    {id: 'properties', type: 'PROPERTIES'},
                    {id: 'template', type: 'TEMPLATE'},
                    {id: 'html', type: 'HTML'}
                ]
            }
        }, {
            map: {zoom: 0, projection: 'EPSG:4326'},
            point: {latlng: {lat: 0, lng: 0}}
        });

        expect(requests.length).toBe(2);
        expect(requests[0].viewIds).toEqual(['properties', 'template']);
        expect(requests[0].request.info_format).toBe('application/json');
        expect(requests[1].viewIds).toEqual(['html']);
        expect(requests[1].request.info_format).toBe('text/html');
    });

    it('buildIdentifyRequest works for wmts layer', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 0,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "wmts",
            name: "layer",
            url: "http://localhost",
            allowedSRS: {
                'EPSG:4326': true
            },
            tileMatrixSet: "EPSG:4326",
            matrixIds: {
                "EPSG:4326": [
                    {
                        identifier: "EPSG:4326:0",
                        ranges: {
                            cols: {
                                max: "1",
                                min: "1"
                            },
                            rows: {
                                max: "0",
                                min: "0"
                            }
                        }
                    }
                ]
            }
        };
        let req1 = buildIdentifyRequest(layer1, props);
        expect(req1.request).toExist();
        expect(req1.request.tilematrix).toBe('EPSG:4326:0');
        expect(req1.request.service).toBe('WMTS');
    });

    it('buildIdentifyRequest works for vector layer', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 43,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "vector",
            name: "layer",
            features: [{properties: {}}]
        };
        let req1 = buildIdentifyRequest(layer1, props);
        expect(req1.request).toExist();
        expect(req1.request.lat).toBe(43);
    });

    it('buildIdentifyRequest works with properties field not defined in the layer object', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 25,
                    lng: 0
                }
            }
        };
        let layer = {
            type: "vector",
            name: "layer",
            features: [{}]
        };
        let req1 = buildIdentifyRequest(layer, props);
        expect(req1.request).toExist();
        expect(req1.request.lat).toBe(25);
    });

    it('buildIdentifyRequest works for 3d tiles', () => {
        const layer = {
            type: "3dtiles"
        };
        const req = buildIdentifyRequest(layer, {});
        expect(req).toEqual({
            request: {
                features: [],
                outputFormat: 'application/json'
            },
            metadata: {
                title: layer.title
            },
            url: 'client'
        });
    });

    it('getViewer and setViewer test', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 0,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "wms",
            queryLayers: ["sublayer1", "sublayer2"],
            name: "layer",
            url: "http://localhost",
            featureInfo: {
                format: "PROPERTIES",
                viewer: {
                    type: 'customViewer'
                }
            }
        };
        let req1 = buildIdentifyRequest(layer1, props);
        expect(req1.request).toExist();
        expect(req1.request.service).toBe('WMS');
        expect(req1.request.info_format).toBe('application/json');
        expect(req1.metadata.viewer.type).toBe('customViewer');

        let get = getViewer(req1.metadata.viewer.type);
        expect(get).toNotExist();
        setViewer('customViewer', <App/>);
        let newGet = getViewer(req1.metadata.viewer.type);
        expect(newGet).toExist();
    });

    it('getValidator for vector layer', () => {
        let response = [
            {
                "response": {
                    "crs": null,
                    "features": [{
                        "type": "Feature",
                        "geometry": {
                            "type": "Point",
                            "coordinates": [10.728187343305999, 43.95330251168864]
                        },
                        "properties": {
                            "OBJECTID_1": 8
                        },
                        "id": 0
                    }
                    ],
                    "totalFeatures": "unknown",
                    "type": "FeatureCollection"
                },
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "PROPERTIES"
            }
        ];

        let validator = getValidator('text/plain');
        let validResponses = validator.getValidResponses(response);
        expect(validResponses.length).toBe(1);
    });

    it('getValidator applies layerMetadata regex to view responses', () => {
        const html = '<html><body><div class="sample">TEST text</div></body></html>';
        const viewResponses = {
            html: {
                response: html,
                queryParams: {info_format: 'text/html'}
            }
        };
        const notMatching = {
            layerMetadata: {title: 'layer', regex: "<table[^>]*>[\\s\\S]*<\\/table>"},
            viewResponses
        };
        const matching = {
            layerMetadata: {title: 'layer', regex: "<div[^>]*>[\\s\\S]*<\\/div>"},
            viewResponses
        };

        const validator = getValidator();
        expect(validator.getValidResponses([notMatching]).length).toBe(0);
        expect(validator.getNoValidResponses([notMatching]).length).toBe(1);
        expect(validator.getValidResponses([matching]).length).toBe(1);
        expect(validator.getNoValidResponses([matching]).length).toBe(0);
    });

    it('getValidator applies layerMetadata regex to responses without views', () => {
        const html = '<html><body><div class="sample">TEST text</div></body></html>';
        const validator = getValidator();
        expect(validator.getValidResponses([{
            response: html,
            queryParams: {info_format: 'text/html'},
            layerMetadata: {regex: "<table[^>]*>[\\s\\S]*<\\/table>"}
        }]).length).toBe(0);
        expect(validator.getValidResponses([{
            response: html,
            queryParams: {info_format: 'text/html'},
            layerMetadata: {regex: "<div[^>]*>[\\s\\S]*<\\/div>"}
        }]).length).toBe(1);
    });

    it('getValidator validates a response when any of its views has content', () => {
        const emptyTextView = {
            response: 'no features were found',
            queryParams: {info_format: 'text/plain'}
        };
        const withFeatures = {
            layerMetadata: {title: 'layer'},
            viewResponses: {
                text: emptyTextView,
                properties: {
                    response: {features: [{id: 'feature-1'}]},
                    queryParams: {info_format: 'application/json'}
                }
            }
        };
        const withoutFeatures = {
            layerMetadata: {title: 'layer'},
            viewResponses: {
                text: emptyTextView,
                properties: {
                    response: {features: []},
                    queryParams: {info_format: 'application/json'}
                }
            }
        };

        const validator = getValidator();
        expect(validator.getValidResponses([withFeatures]).length).toBe(1);
        expect(validator.getNoValidResponses([withFeatures]).length).toBe(0);
        expect(validator.getValidResponses([withoutFeatures]).length).toBe(0);
        expect(validator.getNoValidResponses([withoutFeatures]).length).toBe(1);
    });

    it('getValidResponses for vector layer', ()=>{
        let response = [
            {
                "response": {
                    "crs": null,
                    "features": [{
                        "type": "Feature",
                        "geometry": {
                            "type": "Point",
                            "coordinates": [10.728187343305999, 43.95330251168864]
                        },
                        "properties": {
                            "OBJECTID_1": 8
                        },
                        "id": 0
                    }
                    ],
                    "totalFeatures": "unknown",
                    "type": "FeatureCollection"
                },
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "TEXT"
            },
            {
                "response": {
                    "crs": null,
                    "features": [],
                    "totalFeatures": "unknown",
                    "type": "FeatureCollection"
                },
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "TEXT"
            },
            {
                "response": "no features were found",
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "TEXT"
            },
            {
                "response": "Results for FeatureType 'https://gs-stable.geo-solutions.it/geoserver/geoserver:ny_poi'",
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "TEXT"
            },
            undefined
        ];

        let validator = getValidator();
        let validResponses = validator.getValidResponses(response);
        expect(validResponses.length).toBe(1);

        // Validate format 'JSON'
        response.filter(r=> r !== undefined).forEach(res => {res.format = "JSON"; return res;});
        validResponses = validator.getValidResponses(response);
        expect(validResponses.length).toBe(1);
    });

    it('getNoValidResponses for vector layer', ()=>{
        let response = [
            {
                "response": {
                    "crs": null,
                    "features": [{
                        "type": "Feature",
                        "geometry": {
                            "type": "Point",
                            "coordinates": [10.728187343305999, 43.95330251168864]
                        },
                        "properties": {
                            "OBJECTID_1": 8
                        },
                        "id": 0
                    }
                    ],
                    "totalFeatures": "unknown",
                    "type": "FeatureCollection"
                },
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "TEXT"
            },
            {
                "response": "no features were found",
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "TEXT"
            },
            {
                "response": {
                    features: []
                },
                "queryParams": {
                    "lat": 43.95229339335166,
                    "lng": 10.726776123046875
                },
                "layerMetadata": {
                    "fields": ["OBJECTID_1"],
                    "title": "prova",
                    "resolution": 152.8740565703525,
                    "buffer": 2
                },
                "format": "TEXT"
            },
            undefined
        ];

        let validator = getValidator();
        let noValidResponses = validator.getNoValidResponses(response);
        expect(noValidResponses.length).toBe(3);

        // Validate format 'JSON'
        response.filter(r=> r !== undefined).forEach(res => {res.format = "JSON"; return res;});
        noValidResponses = validator.getNoValidResponses(response);
        expect(noValidResponses.length).toBe(2);

    });

    it('get the label given the text/plain value', () => {
        let label = getLabelFromValue("text/plain");
        expect(label).toBe("TEXT");
    });
    it('get the label given the text/html value', () => {
        let label = getLabelFromValue("text/html");
        expect(label).toBe("HTML");
    });
    it('get the default label given the wrong value', () => {
        let label = getLabelFromValue("text_or_something_else");
        expect(label).toBe("TEXT");
    });

    it('getDefaultInfoFormatValueFromLayer', () => {
        const jsonFormat = getDefaultInfoFormatValueFromLayer({featureInfo: {format: "PROPERTIES"}}, {});
        expect(jsonFormat).toBe('application/json');
        // getDefaultInfoFormatValueFromLayer should also resolve when featureInfo.format corresponds to an info_format key rather then an info view.
        const geojsonPreConfigured = getDefaultInfoFormatValueFromLayer({featureInfo: {format: "GEOJSON"}}, {});
        expect(geojsonPreConfigured).toBe('application/geo+json');
        const jsonFormatFromViews = getDefaultInfoFormatValueFromLayer({featureInfo: {views: [{id: 'main', title: 'Main', type: 'PROPERTIES'}]}}, {});
        expect(jsonFormatFromViews).toBe('application/json');
        const htmlFormat = getDefaultInfoFormatValueFromLayer({}, {format: "text/html"});
        expect(htmlFormat).toBe('text/html');
    });

    it('getLayerFeatureInfo', () => {
        expect(getLayerFeatureInfo()).toEqual({});
        expect(getLayerFeatureInfo({})).toEqual({});
        expect(getLayerFeatureInfo({featureInfo: {format: 'TEXT'}})).toEqual({format: 'TEXT'});
    });

    it('getLayerFeatureInfoViews should normalize legacy featureInfo format', () => {
        expect(getLayerFeatureInfoViews()).toEqual([]);
        expect(getLayerFeatureInfoViews({})).toEqual([]);
        expect(getLayerFeatureInfoViews({}, {defaultType: 'HTML'})).toEqual([{
            id: 'default',
            type: 'HTML'
        }]);
        expect(getLayerFeatureInfoViews({featureInfo: {format: 'TEXT'}})).toEqual([{
            id: 'default',
            type: 'TEXT'
        }]);
        expect(getLayerFeatureInfoViews({featureInfo: {format: 'TEMPLATE', template: '<p>{name}</p>'}})).toEqual([{
            id: 'default',
            type: 'TEMPLATE',
            template: '<p>{name}</p>'
        }]);
    });

    it('getLayerFeatureInfoViews should return configured views with defaults', () => {
        expect(getLayerFeatureInfoViews({
            featureInfo: {
                views: [
                    {id: 'main', title: 'Main', type: 'PROPERTIES'},
                    {template: '<p>{name}</p>', type: 'TEMPLATE'}
                ]
            }
        })).toEqual([
            {id: 'main', title: 'Main', type: 'PROPERTIES'},
            {id: 'view-1', type: 'TEMPLATE', template: '<p>{name}</p>'}
        ]);
    });

    it('getLayerFeatureInfoViews should prefer views over the legacy format', () => {
        const views = [
            {id: 'template-view', title: 'Template identify', type: 'TEMPLATE', template: '<p>NAME</p>'},
            {id: 'text-view', title: 'Text identify', type: 'TEXT'}
        ];
        expect(getLayerFeatureInfoViews({
            featureInfo: {
                format: 'TEXT',
                views
            }
        })).toEqual(views);
    });
    it('getLayerFeatureInfoViews should report external data views regardless of their configuration', () => {
        const layer = {
            featureInfo: {
                views: [{
                    id: 'invalid-external',
                    type: 'EXTERNAL_DATA',
                    featuresService: {}
                }, {
                    id: 'valid-external',
                    type: 'EXTERNAL_DATA',
                    featuresService: {
                        url: '/geoserver/wfs',
                        typeName: 'workspace:external',
                        cqlFilter: "source_id = '${properties.id}'"
                    }
                }]
            }
        };

        expect(getLayerFeatureInfoViews(layer).map(({ id }) => id))
            .toEqual(['invalid-external', 'valid-external']);
    });

    it('isLayerFeatureInfoDisabled should support legacy HIDDEN and disabled flag', () => {
        expect(isLayerFeatureInfoDisabled()).toBe(false);
        expect(isLayerFeatureInfoDisabled({featureInfo: {format: 'TEXT'}})).toBe(false);
        expect(isLayerFeatureInfoDisabled({featureInfo: {format: 'HIDDEN'}})).toBe(true);
        expect(isLayerFeatureInfoDisabled({featureInfo: {disabled: true}})).toBe(true);
        expect(getLayerFeatureInfoViews({featureInfo: {format: 'HIDDEN'}})).toEqual([]);
        expect(getLayerFeatureInfoViews({featureInfo: {disabled: true, views: [{id: 'main', type: 'TEXT'}]}})).toEqual([]);
        expect(getLayerFeatureInfoViews({
            featureInfo: {
                disabled: true,
                views: [{id: 'main', type: 'TEXT'}]
            }
        }, {includeDisabled: true})).toEqual([{
            id: 'main',
            type: 'TEXT'
        }]);
    });

    it('filterRequestParams', () => {
        const excludeParams = ["SLD_BODY"];
        const includeOptions = ["buffer", "cql_filter", "filter", "propertyName"];

        expect(filterRequestParams({
            SLD_BODY: '<Style/>',
            buffer: 'buffer',
            cql_filter: 'cql_filter',
            filter: 'filter',
            propertyName: 'propertyName',
            name: 'layer:01'
        }, [], [])).toEqual({});

        expect(filterRequestParams({
            name: 'layer:01'
        }, includeOptions, excludeParams)).toEqual({});

        expect(filterRequestParams({
            SLD_BODY: '<Style/>',
            buffer: 'buffer',
            cql_filter: 'cql_filter',
            filter: 'filter',
            propertyName: 'propertyName',
            name: 'layer:01'
        }, includeOptions, excludeParams)).toEqual({ buffer: 'buffer', cql_filter: 'cql_filter', filter: 'filter', propertyName: 'propertyName' });
    });

    it('buildIdentifyRequest cql_filter management for wms and wmts2', () => {
        let props = {
            map: {
                zoom: 0,
                projection: 'EPSG:4326'
            },
            point: {
                latlng: {
                    lat: 0,
                    lng: 0
                }
            }
        };
        let layer1 = {
            type: "wms",
            queryLayers: ["sublayer1", "sublayer2"],
            name: "layer",
            url: "http://localhost",
            params: {
                CQL_FILTER: "prop1 = 'value'"
            },
            featureInfo: {
                format: "PROPERTIES",
                viewer: {
                    type: 'customViewer'
                }
            }
        };
        let layer2 = {
            type: "wms",
            queryLayers: ["sublayer1", "sublayer2"],
            name: "layer",
            url: "http://localhost",
            filterObj: {
                filterFields: [
                    {
                        groupId: 1,
                        attribute: "prop2",
                        exception: null,
                        operator: "=",
                        rowId: "3",
                        type: "number",
                        value: "value2"
                    }],
                groupFields: [{
                    id: 1,
                    index: 0,
                    logic: "OR"
                }]
            },
            featureInfo: {
                format: "PROPERTIES",
                viewer: {
                    type: 'customViewer'
                }
            }
        };

        const layer3 = {...layer1, ...layer2};
        const wmts1 = {...layer1, type: "wmts"};
        const wmts2 = { ...layer2, type: "wmts" };
        const wmts3 = { ...layer3, type: "wmts" };
        expect(buildIdentifyRequest(layer1, props).request.CQL_FILTER).toBe("prop1 = 'value'");
        expect(buildIdentifyRequest(layer2, props).request.CQL_FILTER).toBe("(\"prop2\" = 'value2')");
        // the filterObj and CQL_FILTER must be merged into a unique filter
        expect(buildIdentifyRequest(layer3, props).request.CQL_FILTER).toBe("((\"prop2\" = 'value2')) AND (prop1 = 'value')");
        expect(buildIdentifyRequest(wmts1, props).request.CQL_FILTER).toBe("prop1 = 'value'");
        expect(buildIdentifyRequest(wmts2, props).request.CQL_FILTER).toBe("(\"prop2\" = 'value2')");
        // the filterObj and CQL_FILTER must be merged into a unique filter
        expect(buildIdentifyRequest(wmts3, props).request.CQL_FILTER).toBe("((\"prop2\" = 'value2')) AND (prop1 = 'value')");

    });

    it('defaultQueryableFilter should return false if featureInfo format is HIDDEN', () => {

        let layer4 = {
            type: "wms",
            queryLayers: false,
            name: "layer",
            url: "http://localhost",
            featureInfo: {
                format: "HIDDEN",
                viewer: {
                    type: 'customViewer'
                }
            },
            group: 'background',
            queryable: false,
            visibility: false
        };
        let results = defaultQueryableFilter(layer4);
        expect(results).toEqual(false);
    });

    it('defaultQueryableFilter should return false if featureInfo is disabled', () => {
        const layer = {
            type: "wms",
            name: "layer",
            url: "http://localhost",
            featureInfo: {
                disabled: true,
                views: [{ id: 'main', title: 'Main', type: 'TEXT' }]
            },
            queryable: true,
            visibility: true
        };
        expect(defaultQueryableFilter(layer)).toEqual(false);
    });

    it("getMarkerLayer should return layer config", () => {
        let features;
        let styleName;
        let markerLabel;
        let results = getMarkerLayer(
            "GetFeatureInfoHighLight",
            { features },
            styleName,
            {
                overrideOLStyle: true,
                style: {
                    iconUrl:
                        "data:image/png;base64,iVBORw...",
                    shadowUrl:
                        "data:image/png;base64,iVBORw...",
                    iconSize: [25, 41],
                    iconAnchor: [12, 41],
                    popupAnchor: [1, -34],
                    shadowSize: [41, 41],
                    color: "#3388ff",
                    weight: 4,
                    dashArray: "",
                    fillColor: "#3388ff",
                    fillOpacity: 0.2
                }
            },
            markerLabel
        );
        expect(results).toEqual({
            type: "vector",
            visibility: true,
            queryable: false,
            name: "GetFeatureInfoHighLight",
            styleName: "marker",
            label: undefined,
            features: [],
            overrideOLStyle: true,
            style: {
                iconUrl: "data:image/png;base64,iVBORw...",
                shadowUrl: "data:image/png;base64,iVBORw...",
                iconSize: [25, 41],
                iconAnchor: [12, 41],
                popupAnchor: [1, -34],
                shadowSize: [41, 41],
                color: "#3388ff",
                weight: 4,
                dashArray: "",
                fillColor: "#3388ff",
                fillOpacity: 0.2
            }
        });
    });
});
