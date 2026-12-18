/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import MockAdapter from 'axios-mock-adapter';

import axios from '../../../libs/ajax';
import describePois from '../../../test-resources/wfs/describe-pois.json';
import {
    areLayerFeaturesEditable,
    canBrowseFeatures,
    getCapabilities,
    getFeatureSourceUrl,
    getFeatureTypeName,
    getLayerFeatureType,
    getFeatureSource,
    getFeatureSourceByType,
    getFeatureSourceType,
    registerFeatureSource,
    supportsFeatureEditing
} from '../index';
import * as wfs from '../wfs';
import * as vector from '../vector';
import * as arcgis from '../arcgis';
import { UNSUPPORTED } from '../../../utils/arcgis/FilterBuilder';

describe('featuresource registry', () => {
    it('getFeatureSourceType from the layer type', () => {
        expect(getFeatureSourceType({type: 'wfs'})).toBe('wfs');
        expect(getFeatureSourceType({type: 'vector'})).toBe('vector');
        expect(getFeatureSourceType()).toBe(undefined);
    });
    it('getFeatureSourceType of a wms layer follows the linked search service', () => {
        expect(getFeatureSourceType({type: 'wms', search: {type: 'wfs'}})).toBe('wfs');
        expect(getFeatureSourceType({type: 'wms', search: {url: '/dummy'}})).toBe('wms');
    });
    it('getFeatureSourceType ignores the search type of a non wms layer', () => {
        expect(getFeatureSourceType({type: 'vector', search: {type: 'wfs'}})).toBe('vector');
    });
    it('getFeatureSource resolves the registered sources', () => {
        expect(getFeatureSource({type: 'wfs'})).toBe(wfs);
        expect(getFeatureSource({type: 'wms'})).toBe(wfs);
        expect(getFeatureSource({type: 'vector'})).toBe(vector);
        expect(getFeatureSource({type: 'unknown'})).toBe(undefined);
    });
    it('getFeatureTypeName follows the source of the layer', () => {
        expect(getFeatureTypeName({type: 'wfs', name: 'topp:states'})).toBe('topp:states');
        expect(getFeatureTypeName({type: 'wms', name: 'states', search: {type: 'wfs', typeName: 'topp:states'}})).toBe('topp:states');
        expect(getFeatureTypeName({type: 'wms', name: 'states', search: {type: 'wfs'}})).toBe('states');
        expect(getFeatureTypeName({type: 'vector', id: 'layer-01', name: 'my file'})).toBe('layer-01');
        expect(getFeatureTypeName({type: 'vector', name: 'my file'})).toBe('my file');
    });
    it('getFeatureSourceUrl follows the source of the layer', () => {
        expect(getFeatureSourceUrl({type: 'wms', url: '/geoserver/wms', search: {type: 'wfs', url: '/geoserver/wfs'}})).toBe('/geoserver/wfs');
        expect(getFeatureSourceUrl({type: 'wfs', url: '/geoserver/wfs'})).toBe('/geoserver/wfs');
        expect(getFeatureSourceUrl({type: 'vector', url: '/data.json', features: []})).toBe(undefined);
    });
    it('getFeatureSourceUrl of an unregistered type is undefined', () => {
        expect(getFeatureSourceUrl({type: 'wmts', url: '/geoserver/gwc', search: {url: '/geoserver/wfs'}})).toBe(undefined);
        expect(getFeatureSourceUrl()).toBe(undefined);
    });
    it('getLayerFeatureType of a wms layer linked to a wfs', () => {
        const fields = [{name: 'name', alias: 'alias'}];
        expect(getLayerFeatureType({id: 'layer1', type: 'wms', name: 'states', fields, search: {type: 'wfs', url: '/geoserver/wfs', typeName: 'topp:states'}})).toEqual({
            url: '/geoserver/wfs',
            typeName: 'topp:states',
            fields
        });
    });
    it('getLayerFeatureType of a vector layer is named by the layer id', () => {
        expect(getLayerFeatureType({id: 'layer1', type: 'vector', name: 'my file', features: []})).toEqual({
            url: undefined,
            typeName: 'layer1',
            fields: undefined
        });
    });
    it('getFeatureTypeName of an unregistered type falls back to the layer name', () => {
        expect(getFeatureTypeName({type: 'wmts', name: 'tiles'})).toBe('tiles');
        expect(getFeatureTypeName()).toBe(undefined);
    });
    it('canBrowseFeatures', () => {
        expect(canBrowseFeatures({type: 'wms', search: {type: 'wfs', url: '/dummy'}})).toBe(true);
        expect(canBrowseFeatures({type: 'wms'})).toBe(false);
        expect(canBrowseFeatures({type: 'vector'})).toBe(true);
        expect(canBrowseFeatures({type: 'wmts'})).toBe(false);
        expect(canBrowseFeatures()).toBe(false);
    });
    it('supportsFeatureEditing', () => {
        expect(supportsFeatureEditing({type: 'wms'})).toBe(true);
        expect(supportsFeatureEditing({type: 'wfs'})).toBe(true);
        expect(supportsFeatureEditing({type: 'vector'})).toBe(true);
        expect(supportsFeatureEditing({type: 'wmts'})).toBe(false);
    });
    it('areLayerFeaturesEditable', () => {
        expect(areLayerFeaturesEditable({type: 'wms'})).toBe(true);
        expect(areLayerFeaturesEditable({type: 'wms', disableFeaturesEditing: true})).toBe(false);
        expect(areLayerFeaturesEditable({type: 'wmts'})).toBe(false);
    });
    it('getCapabilities defaults to no support for an unregistered type', () => {
        expect(getCapabilities({type: 'wmts'})).toEqual({
            browse: false,
            editing: false,
            attributeFilter: false,
            spatialFilter: false,
            advancedFilter: false,
            mapFilterSync: false,
            download: false
        });
        expect(getCapabilities()).toEqual(getCapabilities({type: 'wmts'}));
    });
    it('getCapabilities of a wfs backed layer', () => {
        const capabilities = getCapabilities({type: 'wms', search: {type: 'wfs', url: '/dummy'}});
        expect(capabilities.browse).toBe(true);
        expect(capabilities.editing).toBe(true);
        expect(capabilities.spatialFilter).toBe(true);
        expect(capabilities.advancedFilter).toBe(true);
        expect(capabilities.mapFilterSync).toBe(true);
        expect(capabilities.download).toBe(true);
        expect(capabilities.attributeFilter.operators).toBe(true);
    });
    it('getCapabilities of a wfs layer with the url on the layer only', () => {
        const capabilities = getCapabilities({type: 'wfs', url: '/geoserver/wfs', search: {type: 'wfs'}});
        expect(capabilities.browse).toBe(true);
        expect(capabilities.download).toBe(true);
    });
    it('getCapabilities of a wms layer with no search service', () => {
        const capabilities = getCapabilities({type: 'wms'});
        expect(capabilities.browse).toBe(false);
        expect(capabilities.download).toBe(false);
    });
    it('getCapabilities of a vector layer', () => {
        const capabilities = getCapabilities({type: 'vector'});
        expect(capabilities.browse).toBe(true);
        expect(capabilities.editing).toBe(true);
        expect(capabilities.spatialFilter).toBe(false);
        expect(capabilities.advancedFilter).toBe(false);
        expect(capabilities.download).toBe(false);
        expect(capabilities.mapFilterSync).toBe(true);
        expect(capabilities.attributeFilter.operators).toBe(false);
    });
    it('registerFeatureSource', () => {
        const source = { describe: () => {}, getFeatures: () => {} };
        registerFeatureSource('test-source', source);
        expect(getFeatureSourceByType('test-source')).toBe(source);
        expect(getFeatureSource({type: 'test-source'})).toBe(source);
    });
});

describe('wfs feature source', () => {
    let mockAxios;
    beforeEach(() => {
        mockAxios = new MockAdapter(axios);
    });
    afterEach(() => {
        mockAxios.restore();
    });
    it('toInfo', () => {
        const info = wfs.toInfo(describePois);
        expect(info.original).toBe(describePois);
        expect(info.geometry.length).toBe(1);
        expect(info.geometry[0].attribute).toBe('the_geom');
        expect(info.attributes.map(({attribute}) => attribute)).toEqual(['NAME', 'THUMBNAIL', 'MAINPAGE']);
        expect(info.schema.geometryAttribute).toBe('the_geom');
        expect(info.attributesJSONSchema.type).toBe('object');
    });
    it('toInfo with fields', () => {
        const info = wfs.toInfo(describePois, [{name: 'NAME', alias: 'Name Alias'}]);
        expect(info.attributes[0].label).toBe('Name Alias');
    });
    it('describe requests the DescribeFeatureType', (done) => {
        mockAxios.onGet().reply((config) => {
            expect(config.url).toContain('request=DescribeFeatureType');
            expect(config.url).toContain('typeName=poi');
            expect(config.url).toContain('version=1.1.0');
            expect(config.url).toContain('outputFormat=application%2Fjson');
            return [200, describePois];
        });
        wfs.describe({}, {url: '/dummy', typeName: 'poi'})
            .then((info) => {
                expect(info.geometry[0].attribute).toBe('the_geom');
                done();
            })
            .catch(done);
    });
    it('describe uses the WFS version of the layer', (done) => {
        mockAxios.onGet().reply((config) => {
            expect(config.url).toContain('version=2.0.0');
            expect(config.url).toContain('typeNames=poi');
            return [200, describePois];
        });
        wfs.describe({search: {wfsVersion: '2.0'}}, {url: '/dummy', typeName: 'poi'})
            .then((info) => {
                expect(info.geometry[0].attribute).toBe('the_geom');
                done();
            })
            .catch(done);
    });
    it('getFeatures sends the request in the WFS version of the layer', (done) => {
        mockAxios.onPost().reply(({ data }) => {
            expect(data).toContain('<wfs:GetFeature service="WFS" version="2.0.0"');
            expect(data).toContain('<wfs:Query typeNames="poi"');
            expect(data).toContain('<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>NAME</fes:ValueReference><fes:Literal>museum</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>');
            expect(data).toNotContain('<ogc:');
            return [200, { type: 'FeatureCollection', features: [] }];
        });
        wfs.getFeatures(
            {type: 'wms', name: 'poi', params: {CQL_FILTER: "NAME = 'museum'"}, search: {type: 'wfs', url: '/dummy', wfsVersion: '2.0.0'}},
            {featureTypeName: 'poi', filterType: 'OGC'},
            {url: '/dummy', featureTypeName: 'poi'}
        ).subscribe((collection) => {
            expect(collection.features).toEqual([]);
            done();
        }, done);
    });
    it('getFeatures keeps the WFS 1.1.0 request for a layer without version', (done) => {
        mockAxios.onPost().reply(({ data }) => {
            expect(data).toContain('<wfs:GetFeature service="WFS" version="1.1.0"');
            expect(data).toContain('<wfs:Query typeName="poi"');
            expect(data).toContain('<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>NAME</ogc:PropertyName><ogc:Literal>museum</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>');
            return [200, { type: 'FeatureCollection', features: [] }];
        });
        wfs.getFeatures(
            {type: 'wms', name: 'poi', params: {CQL_FILTER: "NAME = 'museum'"}, search: {type: 'wfs', url: '/dummy'}},
            {featureTypeName: 'poi', filterType: 'OGC'},
            {url: '/dummy', featureTypeName: 'poi'}
        ).subscribe((collection) => {
            expect(collection.features).toEqual([]);
            done();
        }, done);
    });
    it('describe fails with an invalid json', (done) => {
        mockAxios.onGet().reply(() => [200, 'not a json']);
        wfs.describe({}, {url: '/dummy', typeName: 'poi'})
            .catch((e) => {
                expect(e.code).toBe(wfs.INVALID_JSON);
                done();
            });
    });
});

describe('vector feature source', () => {
    const features = [{
        type: 'Feature',
        geometry: {type: 'Point', coordinates: [0, 0]},
        properties: {name: 'a', count: 1}
    }, {
        type: 'Feature',
        geometry: {type: 'Point', coordinates: [1, 1]},
        properties: {name: 'b', count: 2, flag: true}
    }];
    it('featuresToFeatureType collects every property', () => {
        const featureType = vector.featuresToFeatureType(features, 'test');
        expect(featureType.featureTypes[0].typeName).toBe('test');
        expect(featureType.featureTypes[0].properties.map(({name}) => name)).toEqual(['geometry', 'name', 'count', 'flag']);
    });
    it('featuresToFeatureType types the properties from the values', () => {
        const properties = vector.featuresToFeatureType(features).featureTypes[0].properties;
        expect(properties.map(({localType}) => localType)).toEqual(['Point', 'string', 'number', 'boolean']);
    });
    it('featuresToFeatureType types a Date property as date-time', () => {
        const properties = vector.featuresToFeatureType([{
            type: 'Feature',
            properties: {when: new Date('2015-04-24T00:00:00Z')}
        }]).featureTypes[0].properties;
        expect(properties[0].type).toBe('xsd:date-time');
        expect(properties[0].localType).toBe('date-time');
    });
    it('featuresToFeatureType with no geometry', () => {
        const properties = vector.featuresToFeatureType([{type: 'Feature', properties: {name: 'a'}}]).featureTypes[0].properties;
        expect(properties.map(({name}) => name)).toEqual(['name']);
    });
    it('featuresToFeatureType with mixed geometries describes a generic geometry', () => {
        const featureType = vector.featuresToFeatureType([
            ...features,
            {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]]}, properties: {name: 'c'}}
        ]);
        const [geometry] = featureType.featureTypes[0].properties;
        expect(geometry.name).toBe('geometry');
        expect(geometry.type).toBe('xsd:Geometry');
        expect(geometry.localType).toBe('Geometry');
        expect(vector.toInfo(featureType).schema.geometryType).toBe('Geometry');
    });
    it('featuresToFeatureType ignores the features with no geometry when typing it', () => {
        const [geometry] = vector.featuresToFeatureType([
            ...features,
            {type: 'Feature', geometry: null, properties: {name: 'c'}}
        ]).featureTypes[0].properties;
        expect(geometry.localType).toBe('Point');
    });
    it('featuresToFeatureType with no features', () => {
        expect(vector.featuresToFeatureType().featureTypes[0].properties).toEqual([]);
    });
    it('describe reads the features of the layer', (done) => {
        vector.describe({name: 'test', features})
            .then((info) => {
                expect(info.geometry.length).toBe(1);
                expect(info.geometry[0].attribute).toBe('geometry');
                expect(info.geometry[0].type).toBe('geometry');
                expect(info.schema.geometryAttribute).toBe('geometry');
                expect(info.schema.geometryType).toBe('Point');
                expect(info.attributes.map(({attribute}) => attribute)).toEqual(['name', 'count', 'flag']);
                done();
            })
            .catch(done);
    });
    it('capabilities', () => {
        expect(vector.capabilities()).toEqual({
            browse: true,
            editing: true,
            attributeFilter: { operators: false },
            spatialFilter: false,
            advancedFilter: false,
            mapFilterSync: true,
            download: false
        });
    });
    it('getFeatures filters and sorts client side', (done) => {
        vector.getFeatures({features}, {
            sortOptions: {sortBy: 'count', sortOrder: 'DESC'}
        }).subscribe((collection) => {
            expect(collection.type).toBe('FeatureCollection');
            expect(collection.totalFeatures).toBe(2);
            expect(collection.features.map(({properties}) => properties.count)).toEqual([2, 1]);
            done();
        }, done);
    });
    it('getFeatures does not emit synchronously', () => {
        let emitted = false;
        vector.getFeatures({features}, {}).subscribe(() => {
            emitted = true;
        });
        expect(emitted).toBe(false);
    });
    it('getFeatures returns the requested page', (done) => {
        vector.getFeatures({features}, {}, {startIndex: 1, maxFeatures: 1}).subscribe((collection) => {
            expect(collection.features.length).toBe(1);
            expect(collection.features[0].properties.name).toBe('b');
            expect(collection.totalFeatures).toBe(2);
            done();
        }, done);
    });
    it('getFeatures with no features', (done) => {
        vector.getFeatures({}, {}).subscribe((collection) => {
            expect(collection.features).toEqual([]);
            expect(collection.totalFeatures).toBe(0);
            done();
        }, done);
    });
    describe('saveFeatures', () => {
        const layer = {
            name: 'test',
            features: [
                {type: 'Feature', id: 'f1', geometry: {type: 'Point', coordinates: [0, 0]}, properties: {name: 'a'}},
                {type: 'Feature', id: 'f2', geometry: {type: 'Point', coordinates: [1, 1]}, properties: {name: 'b'}}
            ]
        };
        it('applies the attribute changes', (done) => {
            vector.saveFeatures(layer, {updates: {f2: {name: 'updated'}}}).subscribe((result) => {
                expect(result.layer.features.length).toBe(2);
                expect(result.layer.features[1].properties.name).toBe('updated');
                expect(result.layer.features[0].properties.name).toBe('a');
                done();
            }, done);
        });
        it('applies a geometry change', (done) => {
            vector.saveFeatures(layer, {updates: {f1: {geometry: {type: 'Point', coordinates: [9, 9]}}}}).subscribe((result) => {
                expect(result.layer.features[0].geometry.coordinates).toEqual([9, 9]);
                expect(result.layer.features[0].properties.name).toBe('a');
                done();
            }, done);
        });
        it('removes the deleted features', (done) => {
            vector.saveFeatures(layer, {deletes: [{id: 'f1'}]}).subscribe((result) => {
                expect(result.layer.features.map(({id}) => id)).toEqual(['f2']);
                done();
            }, done);
        });
        it('appends the new features with their changes and without the _new flag', (done) => {
            vector.saveFeatures(layer, {
                inserts: [{type: 'Feature', id: 'f3', _new: true, geometry: null, properties: {}}],
                updates: {f3: {name: 'c'}}
            }).subscribe((result) => {
                expect(result.layer.features.length).toBe(3);
                expect(result.layer.features[2].id).toBe('f3');
                expect(result.layer.features[2].properties.name).toBe('c');
                expect(result.layer.features[2]._new).toBe(undefined);
                done();
            }, done);
        });
        it('does not mutate the layer', (done) => {
            vector.saveFeatures(layer, {deletes: [{id: 'f1'}]}).subscribe(() => {
                expect(layer.features.length).toBe(2);
                done();
            }, done);
        });
        it('with no change returns the same features', (done) => {
            vector.saveFeatures(layer, {}).subscribe((result) => {
                expect(result.layer.features.map(({id}) => id)).toEqual(['f1', 'f2']);
                done();
            }, done);
        });
    });
    it('toInfo', () => {
        const info = vector.toInfo({
            featureTypes: [{
                typeName: 'test',
                properties: [
                    {name: 'geometry', type: 'xsd:Point', localType: 'Point'},
                    {name: 'NAME', type: 'xsd:string', localType: 'string'}
                ]
            }]
        });
        expect(info.geometry.length).toBe(1);
        expect(info.geometry[0].attribute).toBe('geometry');
        expect(info.attributes.map(({attribute}) => attribute)).toEqual(['NAME']);
        expect(info.schema.geometryAttribute).toBe('geometry');
    });
});

describe('wfs feature source transactions', () => {
    let mockAxios;
    beforeEach(() => {
        mockAxios = new MockAdapter(axios);
    });
    afterEach(() => {
        mockAxios.restore();
    });
    const describeFeatureType = {
        "elementFormDefault": "qualified",
        "targetNamespace": "http://localhost:8080/geoserver/mapstore",
        "targetPrefix": "mapstore",
        "featureTypes": [
            {
                "typeName": "TEST_LAYER",
                "properties": [
                    {"name": "Integer", "maxOccurs": 1, "minOccurs": 0, "nillable": true, "type": "xsd:int", "localType": "int"},
                    {"name": "Long", "maxOccurs": 1, "minOccurs": 0, "nillable": true, "type": "xsd:int", "localType": "int"},
                    {"name": "Point", "maxOccurs": 1, "minOccurs": 0, "nillable": true, "type": "gml:Point", "localType": "Point"}
                ]
            }
        ]
    };
    const postBodyOf = (options, done, check) => {
        mockAxios.onPost().reply((config) => {
            try {
                check(config.data);
            } catch (e) {
                done(e);
            }
            return [200, ''];
        });
        wfs.saveFeatures({}, {describe: describeFeatureType, url: '/dummy', ...options})
            .subscribe(() => done(), done);
    };
    it('saveFeatures for a single edit', (done) => {
        postBodyOf({updates: {"TEST_LAYER.13": {"Integer": 50}}}, done, (body) => {
            expect(body).toBe(`<wfs:Transaction service="WFS" version="1.1.0" xmlns:wfs="http://www.opengis.net/wfs" xmlns:gml="http://www.opengis.net/gml" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs" xmlns:mapstore="http://localhost:8080/geoserver/mapstore"><wfs:Update typeName="mapstore:TEST_LAYER"><wfs:Property><wfs:Name>Integer</wfs:Name><wfs:Value>50</wfs:Value></wfs:Property><ogc:Filter><ogc:FeatureId fid="TEST_LAYER.13"/></ogc:Filter></wfs:Update></wfs:Transaction>`);
        });
    });
    it('saveFeatures for a multi edit', (done) => {
        postBodyOf({updates: {"TEST_LAYER.13": {"Integer": 50, "Long": 55}}}, done, (body) => {
            expect(body).toBe(`<wfs:Transaction service="WFS" version="1.1.0" xmlns:wfs="http://www.opengis.net/wfs" xmlns:gml="http://www.opengis.net/gml" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs" xmlns:mapstore="http://localhost:8080/geoserver/mapstore"><wfs:Update typeName="mapstore:TEST_LAYER"><wfs:Property><wfs:Name>Integer</wfs:Name><wfs:Value>50</wfs:Value></wfs:Property>,<wfs:Property><wfs:Name>Long</wfs:Name><wfs:Value>55</wfs:Value></wfs:Property><ogc:Filter><ogc:FeatureId fid="TEST_LAYER.13"/></ogc:Filter></wfs:Update></wfs:Transaction>`);
        });
    });
    it('saveFeatures for a delete', (done) => {
        postBodyOf({deletes: [{id: "TEST_LAYER.13"}]}, done, (body) => {
            expect(body).toContain('<wfs:Delete');
            expect(body).toContain('TEST_LAYER.13');
        });
    });
});

describe('arcgis feature source', () => {
    const metadata = {
        geometryType: 'esriGeometryPoint',
        objectIdField: 'OBJECTID',
        maxRecordCount: 2000,
        advancedQueryCapabilities: { supportsPagination: true },
        fields: [
            { name: 'OBJECTID', alias: 'Id', type: 'esriFieldTypeOID' },
            { name: 'NAME', alias: 'Name Alias', type: 'esriFieldTypeString' }
        ]
    };
    const features = [{
        type: 'Feature',
        id: 1,
        geometry: { type: 'Point', coordinates: [0, 0] },
        properties: { OBJECTID: 1, NAME: 'a' }
    }, {
        type: 'Feature',
        id: 2,
        geometry: { type: 'Point', coordinates: [1, 1] },
        properties: { OBJECTID: 2, NAME: 'b' }
    }];
    let mockAxios;
    beforeEach(() => {
        mockAxios = new MockAdapter(axios);
    });
    afterEach(() => {
        mockAxios.restore();
    });
    it('is registered for the arcgis feature layers', () => {
        expect(getFeatureSource({ type: 'arcgis-feature' })).toBe(arcgis);
        expect(getFeatureSourceType({ type: 'arcgis-feature' })).toBe('arcgis-feature');
    });
    it('getTypeName qualifies the layer index with the service url', () => {
        expect(arcgis.getTypeName({ url: '/rest/services/Test/FeatureServer/', name: '0' }))
            .toBe('/rest/services/Test/FeatureServer/0');
        expect(arcgis.getTypeName({ url: '/rest/services/Test/FeatureServer' }))
            .toBe('/rest/services/Test/FeatureServer/0');
        expect(arcgis.getTypeName({ name: 'standalone' })).toBe('standalone');
    });
    it('capabilities offer the filtering tools and map sync but no write, export or query panel', () => {
        const capabilities = getCapabilities({ type: 'arcgis-feature', url: '/dummy' });
        expect(capabilities.browse).toBe(true);
        expect(capabilities.attributeFilter).toEqual({ operators: true });
        expect(capabilities.spatialFilter).toBe(true);
        expect(capabilities.editing).toBe(false);
        expect(capabilities.advancedFilter).toBe(false);
        expect(capabilities.mapFilterSync).toBe(true);
        expect(capabilities.download).toBe(false);
        expect(canBrowseFeatures({ type: 'arcgis-feature', url: '/dummy' })).toBe(true);
        expect(canBrowseFeatures({ type: 'arcgis-feature' })).toBe(false);
        expect(supportsFeatureEditing({ type: 'arcgis-feature', url: '/dummy' })).toBe(false);
    });
    it('getUrl returns the service url', () => {
        expect(getFeatureSourceUrl({ type: 'arcgis-feature', url: '/dummy' })).toBe('/dummy');
    });
    it('describe builds the info from the layer metadata', (done) => {
        mockAxios.onGet('/arcgis-describe/FeatureServer/0').reply(() => [200, metadata]);
        arcgis.describe({ url: '/arcgis-describe/FeatureServer', name: '0' })
            .then((info) => {
                expect(info.geometry.length).toBe(1);
                expect(info.geometry[0].attribute).toBe('geometry');
                expect(info.attributes.map(({ attribute }) => attribute)).toEqual(['OBJECTID', 'NAME']);
                expect(info.attributes.map(({ label }) => label)).toEqual(['OBJECTID', 'NAME']);
                expect(info.schema.typeName).toBe('/arcgis-describe/FeatureServer/0');
                expect(info.schema.geometryAttribute).toBe('geometry');
                done();
            })
            .catch(done);
    });
    it('describe takes the labels from the fields of the layer', (done) => {
        mockAxios.onGet('/arcgis-fields/FeatureServer/0').reply(() => [200, metadata]);
        arcgis.describe({ url: '/arcgis-fields/FeatureServer', name: '0' }, { fields: [{ name: 'NAME', alias: 'Custom' }] })
            .then((info) => {
                expect(info.attributes.map(({ label }) => label)).toEqual(['OBJECTID', 'Custom']);
                done();
            })
            .catch(done);
    });
    it('getFeatures pages, sorts and filters through the query api', (done) => {
        const requests = [];
        mockAxios.onGet('/arcgis-query/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onGet('/arcgis-query/FeatureServer/0/query').reply((config) => {
            requests.push(config.params);
            return config.params.returnCountOnly
                ? [200, { count: 42 }]
                : [200, { type: 'FeatureCollection', features }];
        });
        arcgis.getFeatures(
            { url: '/arcgis-query/FeatureServer', name: '0' },
            {
                groupFields: [{ id: 1, logic: 'AND', index: 0 }],
                filterFields: [{ attribute: 'NAME', operator: 'ilike', value: 'a', type: 'string', groupId: 1 }]
            },
            { startIndex: 20, maxFeatures: 10, sortOptions: { sortBy: 'NAME', sortOrder: 'D' } }
        ).subscribe((collection) => {
            expect(requests.length).toBe(2);
            expect(requests.every(({ where }) => where.indexOf('UPPER(NAME) LIKE UPPER') !== -1)).toBe(true);
            const page = requests.find(({ returnCountOnly }) => !returnCountOnly);
            expect(page.f).toBe('geojson');
            expect(page.outSR).toBe(4326);
            expect(page.orderByFields).toBe('NAME DESC');
            expect(page.resultOffset).toBe(20);
            expect(page.resultRecordCount).toBe(10);
            expect(collection.features.length).toBe(2);
            expect(collection.totalFeatures).toBe(42);
            expect(collection.numberMatched).toBe(42);
            expect(collection.numberReturned).toBe(2);
            done();
        }, done);
    });
    it('getFeatures orders by the identifier when the grid asks for no sort', (done) => {
        mockAxios.onGet('/arcgis-default-sort/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onGet('/arcgis-default-sort/FeatureServer/0/query').reply((config) => {
            if (!config.params.returnCountOnly) {
                expect(config.params.where).toBe('1=1');
                expect(config.params.orderByFields).toBe('OBJECTID ASC');
            }
            return config.params.returnCountOnly
                ? [200, { count: 2 }]
                : [200, { type: 'FeatureCollection', features }];
        });
        arcgis.getFeatures({ url: '/arcgis-default-sort/FeatureServer', name: '0' }, {}, {})
            .subscribe((collection) => {
                expect(collection.totalFeatures).toBe(2);
                done();
            }, done);
    });
    it('getFeatures pages client side when the service does not support pagination', (done) => {
        const requests = [];
        mockAxios.onGet('/arcgis-nopage/FeatureServer/0')
            .reply(() => [200, { ...metadata, advancedQueryCapabilities: { supportsPagination: false } }]);
        mockAxios.onGet('/arcgis-nopage/FeatureServer/0/query').reply((config) => {
            requests.push(config.params);
            return [200, { type: 'FeatureCollection', features }];
        });
        arcgis.getFeatures(
            { url: '/arcgis-nopage/FeatureServer', name: '0' },
            {},
            { startIndex: 1, maxFeatures: 1 }
        ).subscribe((collection) => {
            expect(requests.length).toBe(1);
            expect(requests[0].resultOffset).toBe(undefined);
            expect(requests[0].resultRecordCount).toBe(undefined);
            expect(collection.features.length).toBe(1);
            expect(collection.features[0].properties.NAME).toBe('b');
            expect(collection.totalFeatures).toBe(2);
            done();
        }, done);
    });
    it('getFeatures unions several requests when a geometry sits under an OR', (done) => {
        const bodies = [];
        const ring = [[[0, 0], [1, 0], [1, 1], [0, 0]]];
        mockAxios.onGet('/arcgis-union/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-union/FeatureServer/0/query').reply((config) => {
            const body = new URLSearchParams(config.data);
            bodies.push(body);
            if (body.get('returnIdsOnly')) {
                return [200, { objectIds: body.get('geometry').indexOf('2') === -1 ? [1, 2] : [2, 3] }];
            }
            return [200, { type: 'FeatureCollection', features }];
        });
        arcgis.getFeatures(
            { url: '/arcgis-union/FeatureServer', name: '0' },
            {
                spatialFieldOperator: 'OR',
                spatialField: [
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: ring } },
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[2, 2], [3, 2], [3, 3], [2, 2]]] } }
                ]
            },
            { startIndex: 0, maxFeatures: 10 }
        ).subscribe((collection) => {
            const idRequests = bodies.filter((body) => body.get('returnIdsOnly'));
            expect(idRequests.length).toBe(2);
            const page = bodies.find((body) => !body.get('returnIdsOnly'));
            expect(page.get('objectIds')).toBe('1,2,3');
            expect(collection.totalFeatures).toBe(3);
            done();
        }, done);
    });
    it('getFeatures intersects the identifiers when two geometries sit under an AND', (done) => {
        const bodies = [];
        mockAxios.onGet('/arcgis-intersect/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-intersect/FeatureServer/0/query').reply((config) => {
            const body = new URLSearchParams(config.data);
            bodies.push(body);
            if (body.get('returnIdsOnly')) {
                // the second geometry is the one carrying a 5
                return [200, { objectIds: body.get('geometry').indexOf('5') === -1 ? [1, 2] : [2, 3] }];
            }
            return [200, { type: 'FeatureCollection', features: [features[1]] }];
        });
        arcgis.getFeatures(
            { url: '/arcgis-intersect/FeatureServer', name: '0' },
            {
                groupFields: [{ id: 1, logic: 'AND', index: 0 }],
                filterFields: [{ attribute: 'NAME', operator: 'ilike', value: 'a', type: 'string', groupId: 1 }],
                spatialFieldOperator: 'AND',
                spatialField: [
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } },
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[5, 5], [6, 5], [6, 6], [5, 5]]] } }
                ]
            },
            { startIndex: 0, maxFeatures: 10 }
        ).subscribe((collection) => {
            const idRequests = bodies.filter((body) => body.get('returnIdsOnly'));
            expect(idRequests.length).toBe(2);
            expect(idRequests.every((body) => body.get('where').indexOf('UPPER(NAME) LIKE UPPER') !== -1)).toBe(true);
            const page = bodies.find((body) => !body.get('returnIdsOnly'));
            expect(page.get('objectIds')).toBe('2');
            expect(collection.totalFeatures).toBe(1);
            done();
        }, done);
    });
    it('getFeatures intersects client side when the service does not support pagination', (done) => {
        mockAxios.onGet('/arcgis-intersect-nopage/FeatureServer/0')
            .reply(() => [200, { ...metadata, advancedQueryCapabilities: { supportsPagination: false } }]);
        mockAxios.onPost('/arcgis-intersect-nopage/FeatureServer/0/query').reply((config) => {
            const body = new URLSearchParams(config.data);
            return [200, {
                type: 'FeatureCollection',
                features: body.get('geometry').indexOf('5') === -1 ? features : [features[1]]
            }];
        });
        arcgis.getFeatures(
            { url: '/arcgis-intersect-nopage/FeatureServer', name: '0' },
            {
                spatialFieldOperator: 'AND',
                spatialField: [
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } },
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[5, 5], [6, 5], [6, 6], [5, 5]]] } }
                ]
            },
            {}
        ).subscribe((collection) => {
            expect(collection.features.length).toBe(1);
            expect(collection.features[0].properties.NAME).toBe('b');
            done();
        }, done);
    });
    it('getFeatures fails rather than dropping a filter it cannot read', (done) => {
        mockAxios.onGet('/arcgis-bad-filter/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onGet('/arcgis-bad-filter/FeatureServer/0/query')
            .reply(() => [200, { type: 'FeatureCollection', features }]);
        arcgis.getFeatures({ url: '/arcgis-bad-filter/FeatureServer', name: '0' }, '{not json', {})
            .subscribe(() => done(new Error('the whole layer should not be returned')), () => done());
    });
    it('getFilterRequestParams gives a where clause for an attribute filter', (done) => {
        mockAxios.onGet('/arcgis-renderer-where/FeatureServer/0').reply(() => [200, metadata]);
        arcgis.getFilterRequestParams(
            { url: '/arcgis-renderer-where/FeatureServer', name: '0' },
            {
                groupFields: [{ id: 1, logic: 'AND', index: 0 }],
                filterFields: [{ attribute: 'NAME', operator: 'ilike', value: 'a', type: 'string', groupId: 1 }]
            }
        ).then((params) => {
            expect(params.where.indexOf('UPPER(NAME) LIKE UPPER') !== -1).toBe(true);
            expect(params.objectIds).toBe(undefined);
            done();
        }).catch(done);
    });
    it('getFilterRequestParams gives nothing when there is nothing to filter', (done) => {
        mockAxios.onGet('/arcgis-renderer-empty/FeatureServer/0').reply(() => [200, metadata]);
        arcgis.getFilterRequestParams({ url: '/arcgis-renderer-empty/FeatureServer', name: '0' }, {})
            .then((params) => {
                expect(params).toEqual({});
                done();
            }).catch(done);
    });
    it('getFilterRequestParams resolves a filter geometry into identifiers', (done) => {
        mockAxios.onGet('/arcgis-renderer-ids/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-renderer-ids/FeatureServer/0/query')
            .reply(() => [200, { objectIds: [4, 7] }]);
        arcgis.getFilterRequestParams(
            { url: '/arcgis-renderer-ids/FeatureServer', name: '0' },
            {
                spatialField: { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }
            }
        ).then((params) => {
            // the renderer spends the geometry of a request on the extent it loads
            expect(params.geometry).toBe(undefined);
            expect(params.objectIds).toBe('4,7');
            done();
        }).catch(done);
    });
    it('getFilterRequestParams draws nothing when a filter geometry matches nothing', (done) => {
        mockAxios.onGet('/arcgis-renderer-none/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-renderer-none/FeatureServer/0/query')
            .reply(() => [200, { objectIds: [] }]);
        arcgis.getFilterRequestParams(
            { url: '/arcgis-renderer-none/FeatureServer', name: '0' },
            {
                spatialField: { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }
            }
        ).then((params) => {
            expect(params.where).toBe('1=0');
            done();
        }).catch(done);
    });
    it('getFilterRequestParams draws nothing when the service answers no match with null identifiers', (done) => {
        mockAxios.onGet('/arcgis-renderer-null/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-renderer-null/FeatureServer/0/query')
            .reply(() => [200, { objectIdFieldName: 'OBJECTID', objectIds: null }]);
        arcgis.getFilterRequestParams(
            { url: '/arcgis-renderer-null/FeatureServer', name: '0' },
            {
                spatialField: { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }
            }
        ).then((params) => {
            expect(params.where).toBe('1=0');
            done();
        }).catch(done);
    });
    it('getFilterRequestParams unions null identifiers with the matches of another geometry', (done) => {
        mockAxios.onGet('/arcgis-renderer-null-or/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-renderer-null-or/FeatureServer/0/query').reply((config) => {
            const body = new URLSearchParams(config.data);
            return [200, { objectIds: body.get('geometry').indexOf('5') === -1 ? null : [3] }];
        });
        arcgis.getFilterRequestParams(
            { url: '/arcgis-renderer-null-or/FeatureServer', name: '0' },
            {
                spatialFieldOperator: 'OR',
                spatialField: [
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } },
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[5, 5], [6, 5], [6, 6], [5, 5]]] } }
                ]
            }
        ).then((params) => {
            expect(params.objectIds).toBe('3');
            done();
        }).catch(done);
    });
    it('getFilterRequestParams rejects as unsupported a filter matching too many identifiers', (done) => {
        const objectIds = Array.from({ length: arcgis.MAX_FILTER_IDS + 1 }, (v, i) => i + 1);
        mockAxios.onGet('/arcgis-renderer-many/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-renderer-many/FeatureServer/0/query').reply(() => [200, { objectIds }]);
        arcgis.getFilterRequestParams(
            { url: '/arcgis-renderer-many/FeatureServer', name: '0' },
            {
                spatialField: { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }
            }
        ).then(() => done(new Error('the filter should be rejected')), (e) => {
            expect(e.code).toBe(UNSUPPORTED);
            done();
        }).catch(done);
    });
    it('getFilterRequestParams intersects the identifiers of two filter geometries', (done) => {
        const bodies = [];
        mockAxios.onGet('/arcgis-renderer-and/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onPost('/arcgis-renderer-and/FeatureServer/0/query').reply((config) => {
            const body = new URLSearchParams(config.data);
            bodies.push(body);
            return [200, { objectIds: body.get('geometry').indexOf('5') === -1 ? [1, 2] : [2, 3] }];
        });
        arcgis.getFilterRequestParams(
            { url: '/arcgis-renderer-and/FeatureServer', name: '0' },
            {
                spatialFieldOperator: 'AND',
                spatialField: [
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } },
                    { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Polygon', coordinates: [[[5, 5], [6, 5], [6, 6], [5, 5]]] } }
                ]
            }
        ).then((params) => {
            expect(bodies.length).toBe(2);
            expect(params.objectIds).toBe('2');
            done();
        }).catch(done);
    });
    it('getFeatures fails with the error of the service', (done) => {
        mockAxios.onGet('/arcgis-error/FeatureServer/0').reply(() => [200, metadata]);
        mockAxios.onGet('/arcgis-error/FeatureServer/0/query')
            .reply(() => [200, { error: { message: 'Invalid where clause' } }]);
        arcgis.getFeatures({ url: '/arcgis-error/FeatureServer', name: '0' }, {}, {})
            .subscribe(() => done(new Error('the query should fail')), (e) => {
                expect(e.message).toBe('Invalid where clause');
                done();
            });
    });
});
