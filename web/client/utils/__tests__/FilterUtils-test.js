/**
 * Copyright 2016, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';

import {
    toCQLFilter,
    toOGCFilterParts,
    toOGCFilter,
    checkOperatorValidity,
    getGetFeatureBase,
    processOGCCrossLayerFilter,
    cqlBooleanField,
    cqlStringField,
    ogcStringField,
    ogcBooleanField,
    getCrossLayerCqlFilter,
    composeAttributeFilters,
    ogcArrayField,
    cqlArrayField,
    processOGCFilterFields,
    processOGCSimpleFilterField,
    processCQLFilterFields,
    processCQLFilterGroup,
    wrapIfNoWildcards,
    mergeFiltersToOGC,
    convertFiltersToOGC,
    convertFiltersToCQL,
    isFilterEmpty,
    isFilterGlobal,
    getFilterWidgetIds,
    isFilterFromWidgetOnly,
    updateLayerLegendFilter,
    resetLayerLegendFilter,
    updateLayerWFSVectorLegendFilter,
    createVectorFeatureFilter,
    setupCrossLayerFilterDefaults,
    getCQLGeometryElement,
    processCQLSpatialFilter,
    roundCircleRingCoordinates,
    CQL_CIRCLE_PRECISION_SAGITTA_RATIO
} from '../FilterUtils';
import { CIRCLE_SAGITTA_RATIO, calculateCircleSegments } from '../CoordinatesUtils';
import { circular } from 'ol/geom/Polygon';
import { getDistance } from 'ol/sphere';
import { INTERACTIVE_LEGEND_ID } from '../LegendUtils';


describe('FilterUtils', () => {
    beforeEach((done) => {
        setTimeout(done);
    });
    afterEach((done) => {
        setTimeout(done);
    });
    it('Calculate OGC filter', () => {
        let filterObj = {
            filterFields: [{
                attribute: "attribute1",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: "value1"
            }, {
                attribute: "attribute2",
                exception: null,
                groupId: 1,
                operator: "=",
                rowId: "2",
                type: "list",
                value: "value2"
            },
            {
                attribute: "attribute3",
                exception: null,
                groupId: 1,
                operator: "=",
                rowId: "3",
                type: "number",
                value: "value1"
            },
            {
                attribute: "attribute4",
                exception: null,
                operator: "><",
                groupId: 1,
                rowId: "4",
                type: "number",
                value: {lowBound: 10, upBound: 20}
            },
            {
                attribute: "attribute5",
                exception: null,
                operator: "isNull",
                groupId: 1,
                rowId: "5",
                type: "string",
                value: ''
            },
            {
                attribute: "attribute5",
                exception: null,
                operator: "ilike",
                groupId: 1,
                rowId: "6",
                type: "string",
                value: 'pa'
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            spatialField: {
                groupId: 1,
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [
                        [1, 2],
                        [2, 3],
                        [3, 4],
                        [4, 5],
                        [5, 6]
                    ],
                    extent: [
                        1, 2, 3, 4, 5
                    ],
                    projection: "EPSG:4326",
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }
        };

        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter).toExist();
    });
    it('Calculate CQL filter', () => {
        let filterObj = {
            filterFields: [{
                groupId: 1,
                attribute: "attribute1",
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: "value1"
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            spatialField: {
                groupId: 1,
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [[
                        [1, 2],
                        [2, 3],
                        [3, 4],
                        [4, 5],
                        [5, 6]
                    ]],
                    extent: [
                        1, 2, 3, 4, 5
                    ],
                    projection: "EPSG:4326",
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }
        };

        let filter = toCQLFilter(filterObj);
        expect(filter).toExist();
        expect(filter).toBe("(\"attribute1\"='value1') AND (INTERSECTS(\"the_geom\",SRID=4326;Polygon((1 2, 2 3, 3 4, 4 5, 5 6, 1 2))))");
    });
    it('Calculate CQL filter without filter projection', () => {
        let filterObj = {
            filterFields: [{
                groupId: 1,
                attribute: "attribute1",
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: "value1"
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            spatialField: {
                groupId: 1,
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [[
                        [1, 2],
                        [2, 3],
                        [3, 4],
                        [4, 5],
                        [5, 6]
                    ]],
                    extent: [
                        1, 2, 3, 4, 5
                    ],
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }
        };

        let filter = toCQLFilter(filterObj);
        expect(filter).toExist();
        expect(filter).toBe("(\"attribute1\"='value1') AND (INTERSECTS(\"the_geom\",Polygon((1 2, 2 3, 3 4, 4 5, 5 6, 1 2))))");
    });
    it('Check for pagination wfs 1.1.0', () => {
        let filterObj = {
            pagination: {
                startIndex: 1,
                maxFeatures: 20
            },
            spatialField: {
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [
                        [1, 2],
                        [2, 3],
                        [3, 4],
                        [4, 5],
                        [5, 6]
                    ],
                    extent: [
                        1, 2, 3, 4, 5
                    ],
                    projection: "EPSG:4326",
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }
        };

        let filter = toOGCFilter("ft_name_test", filterObj, "1.1.0");
        expect(filter.indexOf('maxFeatures="20"') !== -1).toBe(true);
        expect(filter.indexOf('startIndex="1"') !== -1).toBe(true);
    });

    it('Check for no oparation', () => {
        const versionOGC = "1.1.0";
        const nsplaceholder = "ogc";
        const objFilter = {
            featureTypeName: "topp:states",
            groupFields: [{
                id: 1,
                logic: "OR",
                index: 0
            }],
            filterFields: [],
            spatialField: {
                method: null,
                operation: "INTERSECTS",
                geometry: null,
                attribute: "the_geom"
            },
            pagination: {
                startIndex: 0,
                maxFeatures: 20
            },
            filterType: "OGC",
            ogcVersion: "1.1.0",
            sortOptions: null,
            crossLayerFilter: {
                attribute: "the_geom",
                collectGeometries: {
                    queryCollection: {
                        typeName: "topp:states",
                        filterFields: [],
                        geometryName: "the_geom",
                        groupFields: [{
                            id: 1,
                            index: 0,
                            logic: "OR"
                        }]
                    }
                }
            },
            hits: false
        };

        let filterParts = toOGCFilterParts(objFilter, versionOGC, nsplaceholder);
        expect(filterParts).toEqual([]);
    });
    it('Check  for options.cqlFilter add parts to the query', () => {
        const versionOGC = "1.1.0";
        const nsplaceholder = "ogc";
        const objFilter = {
            featureTypeName: "topp:states",
            groupFields: [{
                id: 1,
                logic: "OR",
                index: 0
            }],
            filterFields: [],
            spatialField: {
                method: null,
                operation: "INTERSECTS",
                geometry: null,
                attribute: "the_geom"
            },
            pagination: {
                startIndex: 0,
                maxFeatures: 20
            },
            filterType: "OGC",
            ogcVersion: "1.1.0",
            sortOptions: null,
            options: { cqlFilter: "prop = 'value'"},
            crossLayerFilter: {
                attribute: "the_geom",
                collectGeometries: {
                    queryCollection: {
                        typeName: "topp:states",
                        filterFields: [],
                        geometryName: "the_geom",
                        groupFields: [{
                            id: 1,
                            index: 0,
                            logic: "OR"
                        }]
                    }
                }
            },
            hits: false
        };

        let filterParts = toOGCFilterParts(objFilter, versionOGC, nsplaceholder);
        expect(filterParts[0]).toEqual('<ogc:PropertyIsEqualTo><ogc:PropertyName>prop</ogc:PropertyName><ogc:Literal>value</ogc:Literal></ogc:PropertyIsEqualTo>');
    });
    it('Check date field >< operator', () => {
        const versionOGC = "1.1.0";
        const nsplaceholder = "ogc";
        const startDate = "2000-01-01T00:00:00.000Z";
        const endDate = "3000-01-01T00:00:00.000Z";
        const objFilter = {
            featureTypeName: "topp:states",
            groupFields: [{
                id: 1,
                logic: "OR",
                index: 0
            }],
            filterFields: [{
                attribute: "attributeEmpty",
                groupId: 1,
                exception: null,
                operator: "><",
                rowId: "1",
                type: "date",
                value: {
                    startDate: new Date(startDate),
                    endDate: new Date(endDate)
                }
            }],
            spatialField: {
                method: null,
                operation: "INTERSECTS",
                geometry: null,
                attribute: "the_geom"
            },
            pagination: {
                startIndex: 0,
                maxFeatures: 20
            },
            filterType: "OGC",
            ogcVersion: "1.1.0",
            sortOptions: null
        };

        let filterParts = toOGCFilterParts(objFilter, versionOGC, nsplaceholder);
        expect(filterParts[0]).toEqual('<ogc:PropertyIsBetween>'
            + '<ogc:PropertyName>attributeEmpty</ogc:PropertyName>'
                + '<ogc:LowerBoundary><ogc:Literal>' + startDate + '</ogc:Literal></ogc:LowerBoundary>'
                + '<ogc:UpperBoundary><ogc:Literal>' + endDate + '</ogc:Literal></ogc:UpperBoundary>'
            + '</ogc:PropertyIsBetween>');
        let cqlFilter = toCQLFilter(objFilter);
        expect(cqlFilter).toBe("((attributeEmpty>='2000-01-01T00:00:00.000Z' AND attributeEmpty<='3000-01-01T00:00:00.000Z'))");
    });
    it('Check  for options.cqlFilter are merged with existing fields', () => {
        const versionOGC = "1.1.0";
        const nsplaceholder = "ogc";
        const objFilter = {
            featureTypeName: "topp:states",
            groupFields: [{
                id: 1,
                logic: "OR",
                index: 0
            }],
            filterFields: [{
                attribute: "attributeEmpty",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "string",
                value: ''
            }],
            spatialField: {
                method: null,
                operation: "INTERSECTS",
                geometry: null,
                attribute: "the_geom"
            },
            pagination: {
                startIndex: 0,
                maxFeatures: 20
            },
            filterType: "OGC",
            ogcVersion: "1.1.0",
            sortOptions: null,
            options: { cqlFilter: "prop = 'value'" },
            crossLayerFilter: {
                attribute: "the_geom",
                collectGeometries: {
                    queryCollection: {
                        typeName: "topp:states",
                        filterFields: [],
                        geometryName: "the_geom",
                        groupFields: [{
                            id: 1,
                            index: 0,
                            logic: "OR"
                        }]
                    }
                }
            },
            hits: false
        };

        let filterParts = toOGCFilterParts(objFilter, versionOGC, nsplaceholder);
        const R1 = '<ogc:PropertyIsEqualTo><ogc:PropertyName>attributeEmpty</ogc:PropertyName><ogc:Literal></ogc:Literal></ogc:PropertyIsEqualTo>';
        const R2 = '<ogc:PropertyIsEqualTo><ogc:PropertyName>prop</ogc:PropertyName><ogc:Literal>value</ogc:Literal></ogc:PropertyIsEqualTo>';
        expect(filterParts[0]).toEqual(R1);
        expect(filterParts[1]).toEqual(R2);
        let filter = toOGCFilter("ft_name_test", objFilter, versionOGC, nsplaceholder);
        expect(filter.split("<ogc:Filter>")[1].split("</ogc:Filter>")[0]).toBe(`<ogc:And>${R1}${R2}</ogc:And>`);
    });
    it('Check  for options.cqlFilter are merged with existing fields (wfs 2.0)', () => {
        const versionOGC = "2.0";
        const nsplaceholder = "fes";
        const objFilter = {
            featureTypeName: "topp:states",
            groupFields: [{
                id: 1,
                logic: "OR",
                index: 0
            }],
            filterFields: [{
                attribute: "attributeEmpty",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "string",
                value: ''
            }],
            spatialField: {
                method: null,
                operation: "INTERSECTS",
                geometry: null,
                attribute: "the_geom"
            },
            pagination: {
                startIndex: 0,
                maxFeatures: 20
            },
            filterType: "OGC",
            ogcVersion: "2.0",
            sortOptions: null,
            options: { cqlFilter: "prop = 'value'" },
            crossLayerFilter: {
                attribute: "the_geom",
                collectGeometries: {
                    queryCollection: {
                        typeName: "topp:states",
                        filterFields: [],
                        geometryName: "the_geom",
                        groupFields: [{
                            id: 1,
                            index: 0,
                            logic: "OR"
                        }]
                    }
                }
            },
            hits: false
        };

        let filterParts = toOGCFilterParts(objFilter, versionOGC, nsplaceholder);
        const R1 = '<fes:PropertyIsEqualTo><fes:ValueReference>attributeEmpty</fes:ValueReference><fes:Literal></fes:Literal></fes:PropertyIsEqualTo>';
        const R2 = '<fes:PropertyIsEqualTo><fes:ValueReference>prop</fes:ValueReference><fes:Literal>value</fes:Literal></fes:PropertyIsEqualTo>';
        expect(filterParts[0]).toEqual(R1);
        expect(filterParts[1]).toEqual(R2);
        let filter = toOGCFilter("ft_name_test", objFilter, versionOGC, nsplaceholder);
        expect(filter.split("<fes:Filter>")[1].split("</fes:Filter>")[0]).toBe(`<fes:And>${R1}${R2}</fes:And>`);
    });
    it('Check for pagination wfs 2.0', () => {
        let filterObj = {
            pagination: {
                startIndex: 1,
                maxFeatures: 20
            },
            spatialField: {
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [
                        [1, 2],
                        [2, 3],
                        [3, 4],
                        [4, 5],
                        [5, 6]
                    ],
                    extent: [
                        1, 2, 3, 4, 5
                    ],
                    projection: "EPSG:4326",
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }
        };

        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter.indexOf('count="20"') !== -1).toBe(true);
        expect(filter.indexOf('startIndex="1"') !== -1).toBe(true);
    });
    it('Check for no pagination', () => {
        let filterObj = {
            spatialField: {
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [
                        [1, 2],
                        [2, 3],
                        [3, 4],
                        [4, 5],
                        [5, 6]
                    ],
                    extent: [
                        1, 2, 3, 4, 5
                    ],
                    projection: "EPSG:4326",
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }
        };

        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter.indexOf('count="20"') !== -1).toBe(false);
        expect(filter.indexOf('maxFeatures="20"') !== -1).toBe(false);
        expect(filter.indexOf('startIndex="1"') !== -1).toBe(false);
    });
    it('Check for empty string', () => {
        let filterObj = {
            filterFields: [{
                attribute: "attributeEmpty",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "string",
                value: ''
            }]
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"><fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>attributeEmpty</fes:ValueReference><fes:Literal></fes:Literal></fes:PropertyIsEqualTo></fes:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter).toEqual(expected);
    });
    it('Test checkOperatorValidity', () => {
        const validFilterFields = [{
            attribute: "operatorIsEqaual",
            groupId: 1,
            exception: null,
            operator: "=",
            rowId: "1",
            type: "string",
            value: "value"
        }, {
            attribute: "attributeNull2",
            groupId: 1,
            exception: null,
            operator: "isNull",
            rowId: "3",
            type: "string",
            value: undefined
        }, {
            attribute: "attributeUndefined2",
            groupId: 1,
            exception: null,
            operator: "isNull",
            rowId: "4",
            type: "string",
            value: null // valid value for isnull operator
        }];
        validFilterFields.forEach((f, i) => {
            expect(checkOperatorValidity(f.value, f.operator)).toBe(true, `Failed on ${i}` );
        });
        const invalidFilterFields = [{
            attribute: "attributeNull",
            groupId: 1,
            exception: null,
            operator: "=",
            rowId: "1",
            type: "string",
            value: null
        }, {
            attribute: "attributeUndefined",
            groupId: 1,
            exception: null,
            operator: "=",
            rowId: "2",
            type: "string",
            value: undefined
        }, {
            attribute: "attributeUndefined",
            groupId: 1,
            exception: null
        }];
        invalidFilterFields.forEach((f, i) => {
            expect(checkOperatorValidity(f.value, f.operator)).toBe(false, `Failed on ${i}` );
        });
    });
    it('getGetFeatureBase gets viewParams', () => {
        const version = "2.0";
        const base = getGetFeatureBase(version, null, false, "application/json", {viewParams: "a:b"});
        expect(base.indexOf('viewParams="a:b"') > 0).toBeTruthy();
        expect(getGetFeatureBase(version, null, false, "application/json", { cql_filter: "a:b" }).indexOf('viewParams="a:b"') > 0).toBeFalsy();
    });
    it('getGetFeatureBase excludes xsi:schemaLocation when option noSchemaLocation=true', () => {
        const version = "2.0";
        // use noSchemaLocation
        const base = getGetFeatureBase(version, null, false, "application/json", { noSchemaLocation: true });
        expect(base.indexOf('xsi:schemaLocation=') >= 0).toBeFalsy();
        // default includes
        expect(getGetFeatureBase(version, null, false, "application/json", {}).indexOf('xsi:schemaLocation=') > 0).toBeTruthy();
    });
    it('Check for undefined or null values for string and number and list in ogc filter', () => {
        let filterObj = {
            filterFields: [{
                attribute: "attributeNull",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "string",
                value: null
            }, {
                attribute: "attributeUndefined",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "2",
                type: "string",
                value: undefined
            }]
        };
        let filterObjNumbers = {
            filterFields: [{
                attribute: "attributeNumberNull",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "number",
                value: null
            }, {
                attribute: "attributeNumberUndefined",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "2",
                type: "number",
                value: undefined
            }]
        };
        let filterObjList = {
            filterFields: [{
                attribute: "attributeListNull",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: null
            }, {
                attribute: "attributeListUndefined",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "2",
                type: "list",
                value: undefined
            }]
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        let filterNumber = toOGCFilter("ft_name_test", filterObjNumbers);
        let filterList = toOGCFilter("ft_name_test", filterObjList);
        expect(filter).toEqual(expected);
        expect(filterNumber).toEqual(expected);
        expect(filterList).toEqual(expected);
    });
    it('Check for undefined or null values for string and number and list WITH GROUP in ogc filter', () => {
        let filterObj = {
            filterFields: [{
                attribute: "attributeNull",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "string",
                value: null
            }, {
                attribute: "attributeUndefined",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "2",
                type: "string",
                value: undefined
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }]
        };
        let filterObjNumbers = {
            filterFields: [{
                attribute: "attributeNumberNull",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "number",
                value: null
            }, {
                attribute: "attributeNumberUndefined",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "2",
                type: "number",
                value: undefined
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "AND"
            }]
        };
        let filterObjList = {
            filterFields: [{
                attribute: "attributeListNull",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: null
            }, {
                attribute: "attributeListUndefined",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "2",
                type: "list",
                value: undefined
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "AND NOT"
            }]
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        let filterNumber = toOGCFilter("ft_name_test", filterObjNumbers);
        let filterList = toOGCFilter("ft_name_test", filterObjList);
        expect(filter).toEqual(expected);
        expect(filterNumber).toEqual(expected);
        expect(filterList).toEqual(expected);
    });
    it('Check for undefined or null values for isNull operator in ogc filter', () => {
        let filterObj = {
            filterFields: [{
                attribute: "attributeNull",
                groupId: 1,
                exception: null,
                operator: "isNull",
                rowId: "1",
                type: "string",
                value: null
            }, {
                attribute: "attributeUndefined",
                groupId: 1,
                exception: null,
                operator: "isNull",
                rowId: "2",
                type: "string",
                value: undefined
            }, {
                attribute: "attributeValid",
                groupId: 1,
                exception: null,
                operator: "isNull",
                rowId: "3",
                type: "string",
                value: "isNull"
            }]
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" '
            + 'xmlns:wfs="http://www.opengis.net/wfs/2.0" '
            + 'xmlns:fes="http://www.opengis.net/fes/2.0" '
            + 'xmlns:gml="http://www.opengis.net/gml/3.2" '
            + 'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
            + 'xsi:schemaLocation="http://www.opengis.net/wfs/2.0 '
            + 'http://schemas.opengis.net/wfs/2.0/wfs.xsd '
            + 'http://www.opengis.net/gml/3.2 '
            + 'http://schemas.opengis.net/gml/3.2.1/gml.xsd">'
            + '<wfs:Query '
                + 'typeNames="ft_name_test" srsName="EPSG:4326">'
                + '<fes:Filter>'
                    + '<fes:PropertyIsNull><fes:ValueReference>attributeNull</fes:ValueReference></fes:PropertyIsNull>'
                    + '<fes:PropertyIsNull><fes:ValueReference>attributeUndefined</fes:ValueReference></fes:PropertyIsNull>'
                    + '<fes:PropertyIsNull><fes:ValueReference>attributeValid</fes:ValueReference></fes:PropertyIsNull>'
                    + '</fes:Filter>'
                + '</wfs:Query>'
            + '</wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter).toEqual(expected);
    });
    it('Check with no filterFields or empty array for filterFields', () => {
        let filterObj = {
            filterFields: []
        };
        let filterObjNoFields1 = {
            filterFields: null
        };
        let filterObjNoFields2 = {};
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        let filterNoFields1 = toOGCFilter("ft_name_test", filterObjNoFields1);
        let filterNoFields2 = toOGCFilter("ft_name_test", filterObjNoFields2);
        expect(filter).toEqual(expected);
        expect(filterNoFields1).toEqual(expected);
        expect(filterNoFields2).toEqual(expected);
    });
    it('Check with filter type of list in filterFields', () => {
        let filterObj = {
            filterFields: [{
                attribute: "attribute1",
                groupId: 1,
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: "value1"
            }]
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"><fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>attribute1</fes:ValueReference><fes:Literal>value1</fes:Literal></fes:PropertyIsEqualTo></fes:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter).toEqual(expected);
    });
    it('Check SimpleFilterField ogc', () => {
        let filterObj = {
            simpleFilterFields: [{
                "fieldId": 1,
                "label": "Highway System",
                "attribute": "highway_system",
                "multivalue": false,
                "values": ["state"],
                "optionsValues": ["local", "state"],
                "optionsLabels": {
                    "local": "Local",
                    "state": "State"
                },
                "type": "list",
                "operator": "=",
                "required": true,
                "sort": "ASC",
                "defaultExpanded": true,
                "collapsible": true
            }]
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"><fes:Filter><fes:And><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>highway_system</fes:ValueReference><fes:Literal>state</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:And></fes:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter).toEqual(expected);
    });
    it('Check SpatialFilterField ogc 1.0.0 Polygon', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                "geometry": {
                    "type": "Polygon",
                    "projection": "EPSG:4326",
                    "coordinates": [[[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]]]
                }
            }
        };
        let expected = '<wfs:GetFeature service="WFS" version="1.0.0" outputFormat="GML2" xmlns:gml="http://www.opengis.net/gml" xmlns:wfs="http://www.opengis.net/wfs" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs http://schemas.opengis.net/wfs/1.0.0/WFS-basic.xsd"><wfs:Query typeName="ft_name_test" srsName="EPSG:4326"><ogc:Filter><ogc:Intersects><ogc:PropertyName>geometry</ogc:PropertyName><gml:Polygon srsName="EPSG:4326"><gml:outerBoundaryIs><gml:LinearRing><gml:coordinates>1,1 1,2 2,2 2,1 1,1</gml:coordinates></gml:LinearRing></gml:outerBoundaryIs></gml:Polygon></ogc:Intersects></ogc:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj, "1.0.0");
        expect(filter).toEqual(expected);
    });
    it('Check SpatialFilterField ogc 1.0.0 Point', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                "geometry": {
                    "type": "Point",
                    "projection": "EPSG:4326",
                    "coordinates": [1, 1]
                }
            }
        };
        let expected = '<wfs:GetFeature service="WFS" version="1.0.0" outputFormat="GML2" xmlns:gml="http://www.opengis.net/gml" xmlns:wfs="http://www.opengis.net/wfs" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs http://schemas.opengis.net/wfs/1.0.0/WFS-basic.xsd"><wfs:Query typeName="ft_name_test" srsName="EPSG:4326"><ogc:Filter><ogc:Intersects><ogc:PropertyName>geometry</ogc:PropertyName><gml:Point srsDimension="2" srsName="EPSG:4326"><gml:coord><X>1</X><Y>1</Y></gml:coord></gml:Point></ogc:Intersects></ogc:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj, "1.0.0");
        expect(filter).toEqual(expected);
    });
    it('Check SpatialFilterField normalizeVersion', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                "geometry": {
                    "type": "Point",
                    "projection": "EPSG:4326",
                    "coordinates": [1, 1]
                }
            }
        };

        let expected = '<wfs:GetFeature service="WFS" version="1.0.0" outputFormat="GML2" xmlns:gml="http://www.opengis.net/gml" xmlns:wfs="http://www.opengis.net/wfs" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs http://schemas.opengis.net/wfs/1.0.0/WFS-basic.xsd"><wfs:Query typeName="ft_name_test" srsName="EPSG:4326"><ogc:Filter><ogc:Intersects><ogc:PropertyName>geometry</ogc:PropertyName><gml:Point srsDimension="2" srsName="EPSG:4326"><gml:coord><X>1</X><Y>1</Y></gml:coord></gml:Point></ogc:Intersects></ogc:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj, "1.0");
        expect(filter).toEqual(expected);
    });
    it('Check SpatialFilterField ogc 1.1.0 Polygon', () => {
        let filterObj = {
            spatialField: {
                "attribute": "geometry",
                "operation": "INTERSECTS",
                "geometry": {
                    "type": "Polygon",
                    "projection": "EPSG:4326",
                    "coordinates": [[[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]]]
                }
            }
        };
        let expected = '<wfs:GetFeature service="WFS" version="1.1.0" xmlns:gml="http://www.opengis.net/gml" xmlns:wfs="http://www.opengis.net/wfs" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs http://schemas.opengis.net/wfs/1.1.0/wfs.xsd"><wfs:Query typeName="ft_name_test" srsName="EPSG:4326"><ogc:Filter><ogc:Intersects><ogc:PropertyName>geometry</ogc:PropertyName><gml:Polygon srsName="EPSG:4326"><gml:exterior><gml:LinearRing><gml:posList>1 1 1 2 2 2 2 1 1 1</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></ogc:Intersects></ogc:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj, "1.1.0");
        expect(filter).toEqual(expected);
    });
    it('Check SpatialFilterField ogc 1.1.0 Point', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                "geometry": {
                    "type": "Point",
                    "projection": "EPSG:4326",
                    "coordinates": [1, 1]
                }
            }
        };
        let expected = '<wfs:GetFeature service="WFS" version="1.1.0" xmlns:gml="http://www.opengis.net/gml" xmlns:wfs="http://www.opengis.net/wfs" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs http://schemas.opengis.net/wfs/1.1.0/wfs.xsd"><wfs:Query typeName="ft_name_test" srsName="EPSG:4326"><ogc:Filter><ogc:Intersects><ogc:PropertyName>geometry</ogc:PropertyName><gml:Point srsDimension="2" srsName="EPSG:4326"><gml:pos>1 1</gml:pos></gml:Point></ogc:Intersects></ogc:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj, "1.1.0");
        expect(filter).toEqual(expected);
    });
    it('Check SpatialFilterField ogc 2.0 Point', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                "geometry": {
                    "type": "Point",
                    "projection": "EPSG:4326",
                    "coordinates": [1, 1]
                }
            }
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"><fes:Filter><fes:Intersects><fes:ValueReference>geometry</fes:ValueReference><gml:Point gml:id="ID" srsDimension="2" srsName="EPSG:4326"><gml:pos>1 1</gml:pos></gml:Point></fes:Intersects></fes:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj, "2.0");
        expect(filter.replace(/gml:id="ms-[a-z0-9]+-\d+"/g, 'gml:id="ID"')).toEqual(expected);
    });
    it('Check SpatialFilterField ogc 2.0 Polygon', () => {
        let filterObj = {
            spatialField: {
                "attribute": "geometry",
                "operation": "INTERSECTS",
                "geometry": {
                    "type": "Polygon",
                    "projection": "EPSG:4326",
                    "coordinates": [[[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]]]
                }
            }
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"><fes:Filter><fes:Intersects><fes:ValueReference>geometry</fes:ValueReference><gml:Polygon gml:id="ID" srsName="EPSG:4326"><gml:exterior><gml:LinearRing><gml:posList>1 1 1 2 2 2 2 1 1 1</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></fes:Intersects></fes:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj, "2.0");
        expect(filter.replace(/gml:id="ms-[a-z0-9]+-\d+"/g, 'gml:id="ID"')).toEqual(expected);
    });
    it('Check SpatialFilterField ogc default version is 2.0', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                "geometry": {
                    "type": "Point",
                    "projection": "EPSG:4326",
                    "coordinates": [1, 1]
                }
            }
        };
        let expected = '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"><fes:Filter><fes:Intersects><fes:ValueReference>geometry</fes:ValueReference><gml:Point gml:id="ID" srsDimension="2" srsName="EPSG:4326"><gml:pos>1 1</gml:pos></gml:Point></fes:Intersects></fes:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter.replace(/gml:id="ms-[a-z0-9]+-\d+"/g, 'gml:id="ID"')).toEqual(expected);
    });
    it('Check SpatialFilterField OGC collectGeometries', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                collectGeometries: {
                    queryCollection: {
                        typeName: "TEST",
                        cqlFilter: "INCLUDE",
                        geometryName: "GEOMETRY"
                    }
                },
                "geometry": {
                    "type": "Point",
                    "projection": "EPSG:4326",
                    "coordinates": [1, 1]
                }
            }
        };
        const expectedGeom = "<fes:Intersects>"
         + '<fes:ValueReference>geometry</fes:ValueReference>'
         + '<fes:Function name="collectGeometries">'
         + '<fes:Function name="queryCollection">'
         + '<fes:Literal>TEST</fes:Literal>'
         + '<fes:Literal>GEOMETRY</fes:Literal>'
         + '<fes:Literal><![CDATA[INCLUDE]]></fes:Literal>'
         + '</fes:Function></fes:Function>'
         + "</fes:Intersects>";
        let expected =
            '<wfs:GetFeature service="WFS" version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/wfs/2.0 http://schemas.opengis.net/wfs/2.0/wfs.xsd http://www.opengis.net/gml/3.2 http://schemas.opengis.net/gml/3.2.1/gml.xsd"><wfs:Query typeNames="ft_name_test" srsName="EPSG:4326"><fes:Filter>'
            + expectedGeom
            + '</fes:Filter></wfs:Query></wfs:GetFeature>';
        let filter = toOGCFilter("ft_name_test", filterObj);
        expect(filter).toEqual(expected);
    });
    it('Check SpatialFilterField CQL collectGeometries', () => {
        let filterObj = {
            spatialField: {
                "operation": "INTERSECTS",
                "attribute": "geometry",
                collectGeometries: {
                    queryCollection: {
                        typeName: "TEST",
                        cqlFilter: "INCLUDE",
                        geometryName: "GEOMETRY"
                    }
                },
                "geometry": {
                    "type": "Point",
                    "projection": "EPSG:4326",
                    "coordinates": [1, 1]
                }
            }
        };

        let filter = toCQLFilter(filterObj);
        expect(filter).toEqual('(INTERSECTS("geometry",collectGeometries(queryCollection(\'TEST\', \'GEOMETRY\',\'INCLUDE\'))))');
    });
    it('Check SpatialFilterField cql', () => {
        let filterObj = {
            simpleFilterFields: [{
                "fieldId": 1,
                "label": "Highway System",
                "attribute": "highway_system",
                "multivalue": false,
                "values": ["state"],
                "type": "list",
                "operator": "=",
                "optionsValues": ["local", "state"],
                "optionsLabels": {
                    "local": "Local",
                    "state": "State"
                },
                "required": true,
                "sort": "ASC",
                "defaultExpanded": true,
                "collapsible": true
            }]
        };
        let expected = "((highway_system IN('state')))";
        let filter = toCQLFilter(filterObj);
        expect(filter).toEqual(expected);
    });
    it('Check CrossLayerFilter segment generation', () => {
        let crossLayerFilterObj = {
            operation: "INTERSECTS",
            attribute: "roads_geom",
            collectGeometries: {queryCollection: {
                typeName: "regions",
                geometryName: "regions_geom",
                cqlFilter: "area > 10"
            }}
        };
        let expected = "<ogc:Intersects>"
         + '<ogc:PropertyName>roads_geom</ogc:PropertyName>'
         + '<ogc:Function name="collectGeometries">'
         + '<ogc:Function name="queryCollection">'
         + '<ogc:Literal>regions</ogc:Literal>'
         + '<ogc:Literal>regions_geom</ogc:Literal>'
         + '<ogc:Literal><![CDATA[area > 10]]></ogc:Literal>'
         + '</ogc:Function></ogc:Function>'
         + "</ogc:Intersects>";

        let filter = processOGCCrossLayerFilter(crossLayerFilterObj);
        expect(filter).toEqual(expected);
    });

    it('Check if toOGCFilter generate double bbox', () => {
        const filterObj = {
            featureTypeName: 'feature',
            filterFields: [],
            filterType: 'OGC',
            groupFields: [{id: 1, index: 0, logic: 'OR'}],
            hits: false,
            ogcVersion: '1.1.0',
            pagination: {
                maxFeatures: 20,
                startIndex: 0
            },
            sortOptions: null,
            spatialField: {
                attribute: 'the_geom',
                geometry: {
                    center: [174.19921875, 24.04052578726085],
                    coordinates: [
                        [[[-180, -10.228437266155943], [-180, 58.309488840677645], [-125.33203125, 58.309488840677645], [-125.33203125, -10.228437266155943], [-180, -10.228437266155943]]],
                        [[[113.73046875, -10.228437266155943], [113.73046875, 58.309488840677645], [180, 58.309488840677645], [180, -10.228437266155943], [113.73046875, -10.228437266155943]]]
                    ],
                    extent: [
                        [-180, 23.200960808078566, -134.47265625, 54.39335222384589],
                        [160.400390625, 23.200960808078566, 180, 54.39335222384589]
                    ],
                    projection: 'EPSG:4326',
                    radius: 0,
                    type: 'MultiPolygon'
                },
                method: 'Viewport',
                operation: 'BBOX'
            }
        };

        const expected = '<wfs:GetFeature ' +
          'startIndex="0" ' +
          'maxFeatures="20" ' +
          'service="WFS" ' +
          'version="1.1.0" ' +
          'xmlns:gml="http://www.opengis.net/gml" ' +
          'xmlns:wfs="http://www.opengis.net/wfs" ' +
          'xmlns:ogc="http://www.opengis.net/ogc" ' +
          'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
          'xsi:schemaLocation="http://www.opengis.net/wfs http://schemas.opengis.net/wfs/1.1.0/wfs.xsd">' +
          '<wfs:Query typeName="feature" srsName="EPSG:4326">' +
            '<ogc:Filter>' +
              '<ogc:Or>' +
                '<ogc:BBOX>' +
                  '<ogc:PropertyName>the_geom</ogc:PropertyName>' +
                  '<gml:Envelope srsName="EPSG:4326">' +
                    '<gml:lowerCorner>-180 23.200960808078566</gml:lowerCorner>' +
                    '<gml:upperCorner>-134.47265625 54.39335222384589</gml:upperCorner>' +
                  '</gml:Envelope>' +
                '</ogc:BBOX>' +
                '<ogc:BBOX>' +
                  '<ogc:PropertyName>the_geom</ogc:PropertyName>' +
                  '<gml:Envelope srsName="EPSG:4326">' +
                    '<gml:lowerCorner>160.400390625 23.200960808078566</gml:lowerCorner>' +
                    '<gml:upperCorner>180 54.39335222384589</gml:upperCorner>' +
                  '</gml:Envelope>' +
                '</ogc:BBOX>' +
              '</ogc:Or>' +
            '</ogc:Filter>' +
          '</wfs:Query>' +
        '</wfs:GetFeature>';

        expect(toOGCFilter(filterObj.featureTypeName, filterObj, filterObj.ogcVersion, filterObj.sortOptions, filterObj.hits)).toEqual(expected);
    });
    it('Check if cqlBooleanField(attribute, operator, value)', () => {
        // testing operators
        expect(cqlBooleanField("attribute_1", "=", true)).toBe("\"attribute_1\"='true'");
        expect(cqlBooleanField("attribute_1", "=", false)).toBe("\"attribute_1\"='false'");
        expect(cqlBooleanField("attribute_1", "=", "true")).toBe("\"attribute_1\"='true'");
        expect(cqlBooleanField("attribute_1", "=", "false")).toBe("\"attribute_1\"='false'");
        expect(cqlBooleanField("attribute_1", "<", true)).toBe("");
        expect(cqlBooleanField("attribute_1", "like", true)).toBe("");
        // testing falsy values
        expect(cqlBooleanField("attribute_1", "=", "")).toBe("");
        expect(cqlBooleanField("attribute_1", "=", undefined)).toBe("");
        expect(cqlBooleanField("attribute_1", "=", null)).toBe("");
    });
    it('Check if cqlStringField(attribute, operator, value)', () => {
        // testing operator =
        expect(cqlStringField("attribute_1", "=", "Alabama")).toBe("\"attribute_1\"='Alabama'");
        // test escape single quotes
        expect(cqlStringField("attribute_1", "=", "PRE'")).toBe("\"attribute_1\"='PRE'''");
        // test <>
        expect(cqlStringField("attribute_1", "<>", "Alabama")).toBe("\"attribute_1\"<>'Alabama'");
        // test ilike
        expect(cqlStringField("attribute_1", "ilike", "A")).toBe("strToLowerCase(\"attribute_1\") LIKE '%a%'");
        // test LIKE
        expect(cqlStringField("attribute_1", "like", "A")).toBe("\"attribute_1\" LIKE '%A%'");
        // test ilike with wildcard at the beginning
        expect(cqlStringField("attribute_1", "ilike", "*A")).toBe("strToLowerCase(\"attribute_1\") LIKE '%a'");
        // test LIKE with wildcard at the beginning
        expect(cqlStringField("attribute_1", "like", "*A")).toBe("\"attribute_1\" LIKE '%A'");
        // test ilike with wildcard at the end
        expect(cqlStringField("attribute_1", "ilike", "A*")).toBe("strToLowerCase(\"attribute_1\") LIKE 'a%'");
        // test LIKE with wildcard at the end
        expect(cqlStringField("attribute_1", "like", "A*")).toBe("\"attribute_1\" LIKE 'A%'");
        // test ilike wrapped with wildcard
        expect(cqlStringField("attribute_1", "ilike", "*A*")).toBe("strToLowerCase(\"attribute_1\") LIKE '%a%'");
        // test LIKE wrapped with wildcard
        expect(cqlStringField("attribute_1", "like", "*A*")).toBe("\"attribute_1\" LIKE '%A%'");
    });
    it('Check if ogcStringField(attribute, operator, value, ns)', () => {
        // testing operator =
        expect(ogcStringField("attribute_1", "=", "Alabama", "ogc")).toBe("<ogc:PropertyIsEqualTo><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>Alabama</ogc:Literal></ogc:PropertyIsEqualTo>");
        expect(ogcStringField("attribute_1", "<>", "Alabama", "ogc")).toBe("<ogc:PropertyIsNotEqualTo><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>Alabama</ogc:Literal></ogc:PropertyIsNotEqualTo>");
        expect(ogcStringField("attribute_1", "like", "Alabama", "ogc")).toBe("<ogc:PropertyIsLike matchCase=\"true\" wildCard=\"*\" singleChar=\".\" escapeChar=\"!\"><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>*Alabama*</ogc:Literal></ogc:PropertyIsLike>");
        expect(ogcStringField("attribute_1", "ilike", "Alabama", "ogc")).toBe("<ogc:PropertyIsLike matchCase=\"false\" wildCard=\"*\" singleChar=\".\" escapeChar=\"!\"><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>*Alabama*</ogc:Literal></ogc:PropertyIsLike>");
        expect(ogcStringField("attribute_1", "isNull", "", "ogc")).toBe("<ogc:PropertyIsNull><ogc:PropertyName>attribute_1</ogc:PropertyName></ogc:PropertyIsNull>");
    });
    it('Check if ogcBooleanField(attribute, operator, value, nsplaceholder)', () => {
        // testing operators
        expect(ogcBooleanField("attribute_1", "=", true, "ogc"))
            .toBe("<ogc:PropertyIsEqualTo><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>true</ogc:Literal></ogc:PropertyIsEqualTo>");
        expect(ogcBooleanField("attribute_1", "=", false, "ogc"))
            .toBe("<ogc:PropertyIsEqualTo><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>false</ogc:Literal></ogc:PropertyIsEqualTo>");
        expect(ogcBooleanField("attribute_1", "=", "true", "ogc"))
            .toBe("<ogc:PropertyIsEqualTo><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>true</ogc:Literal></ogc:PropertyIsEqualTo>");
        expect(ogcBooleanField("attribute_1", "=", "false", "ogc"))
            .toBe("<ogc:PropertyIsEqualTo><ogc:PropertyName>attribute_1</ogc:PropertyName><ogc:Literal>false</ogc:Literal></ogc:PropertyIsEqualTo>");
        expect(ogcBooleanField("attribute_1", "<", true, "ogc")).toBe("");
        expect(ogcBooleanField("attribute_1", "<", false, "ogc")).toBe("");
        expect(ogcBooleanField("attribute_1", "<", true, "ogc")).toBe("");
        expect(ogcBooleanField("attribute_1", "like", true, "ogc")).toBe("");
        // testing falsy values
        expect(ogcBooleanField("attribute_1", "=", "", "ogc")).toBe("");
        expect(ogcBooleanField("attribute_1", "=", undefined, "ogc")).toBe("");
        expect(ogcBooleanField("attribute_1", "=", null, "ogc")).toBe("");

    });
    it('Calculate CQL filter for number with value 0', () => {
        let filterObj = {
            filterFields: [
                {
                    groupId: 1,
                    attribute: "attribute3",
                    exception: null,
                    operator: "=",
                    rowId: "3",
                    type: "number",
                    value: 0
                }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }]
        };

        let filter = toCQLFilter(filterObj);
        expect(filter).toExist();
        expect(filter).toBe("(\"attribute3\" = \'0\')");
    });
    it('Calculate CQL filter for string  and LIKE operator', () => {
        let filterObj = {
            filterFields: [
                {
                    groupId: 1,
                    attribute: "attribute3",
                    exception: null,
                    operator: "like",
                    rowId: "3",
                    type: "string",
                    value: "val"
                }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }]
        };

        let filter = toCQLFilter(filterObj);
        expect(filter).toExist();
        expect(filter).toBe("(\"attribute3\" LIKE \'%val%\')");
    });
    it('Calculate one single sub group CQL filter', () => {
        const filterObject = {
            "featureTypeName": "topp:states",
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                },
                {
                    "id": 1545410762560,
                    "logic": "OR",
                    "groupId": 1,
                    "index": 1
                }
            ],
            "filterFields": [
                {
                    "rowId": 1545410763916,
                    "groupId": 1545410762560,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Alabama",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                }
            ],
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "pagination": null,
            "filterType": "OGC",
            "ogcVersion": "1.1.0",
            "sortOptions": null,
            "crossLayerFilter": null,
            "hits": false
        };
        expect(toCQLFilter(filterObject)).toBe('(("STATE_NAME"=\'Alabama\'))');
    });
    it('Calculate multiple sub group CQL filter', () => {
        const filterObject = {
            "featureTypeName": "topp:states",
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                },
                {
                    "id": 1545411893128,
                    "logic": "OR",
                    "groupId": 1,
                    "index": 1
                }
            ],
            "filterFields": [
                {
                    "rowId": 1545411885028,
                    "groupId": 1,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Alabama",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                },
                {
                    "rowId": 1545411894600,
                    "groupId": 1545411893128,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Arizona",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                },
                {
                    "rowId": 1545411900160,
                    "groupId": 1545411893128,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Arkansas",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "loading": false,
                    "openAutocompleteMenu": false,
                    "options": {
                        "STATE_NAME": []
                    }
                }
            ],
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "pagination": null,
            "filterType": "OGC",
            "ogcVersion": "1.1.0",
            "sortOptions": null,
            "crossLayerFilter": null,
            "hits": false
        };
        expect(toCQLFilter(filterObject)).toBe("(\"STATE_NAME\"='Alabama' OR (\"STATE_NAME\"='Arizona' OR \"STATE_NAME\"='Arkansas'))");
    });
    it('isNull operator in CQL filter', () => {
        const filterObj = {
            "searchUrl": null,
            "featureTypeConfigUrl": null,
            "showGeneratedFilter": false,
            "attributePanelExpanded": true,
            "spatialPanelExpanded": true,
            "crossLayerExpanded": true,
            "showDetailsPanel": false,
            "groupLevels": 5,
            "useMapProjection": false,
            "toolbarEnabled": true,
            "groupFields": [
                {
                    "id": 1,
                    "logic": "NOR",
                    "index": 0
                }
            ],
            "maxFeaturesWPS": 5,
            "filterFields": [
                {
                    "rowId": 1680880641587,
                    "groupId": 1,
                    "attribute": "STATE_NAME",
                    "operator": "isNull",
                    "value": null,
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null
                }
            ],
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            }
        };
        expect(toCQLFilter(filterObj)).toBe('(NOT (isNull("STATE_NAME")=true))');

    });
    it('getCrossLayerCqlFilter', () => {
        const filter = getCrossLayerCqlFilter({
            collectGeometries: {
                queryCollection: {
                    filterFields: [
                        {
                            groupId: 1,
                            attribute: "attribute3",
                            exception: null,
                            operator: "like",
                            rowId: "3",
                            type: "string",
                            value: "val"
                        }],
                    groupFields: [{
                        id: 1,
                        index: 0,
                        logic: "OR"
                    }]
                }
            }
        });
        expect(filter).toExist();
        expect(filter).toBe("(\"attribute3\" LIKE \'%val%\')");
    });
    it('toCQLFilter with crossLayerFilter only attribute filters', () => {
        const filterObj = {
            crossLayerFilter: {
                operation: "INTERSECTS",
                attribute: "the_geom",
                collectGeometries: {
                    queryCollection: {
                        typeName: "highway_shields",
                        geometryName: "the_geom",
                        filterFields: [{
                            groupId: 1,
                            attribute: "speed",
                            operator: "=",
                            value: "10",
                            type: "string"
                        }],
                        groupFields: [{id: 1, index: 0, logic: "OR"}]
                    }
                }
            }
        };
        const result = toCQLFilter(filterObj);
        expect(result).toExist();
        expect(result).toBe("(INTERSECTS(the_geom,collectGeometries(queryCollection('highway_shields', 'the_geom','(\"speed\"=''10'')'))))");
    });
    it('toCQLFilter with crossLayerFilter and area of interest enabled', () => {
        const filterObj = {
            spatialField: {
                attribute: "the_geom",
                operation: "INTERSECTS",
                geometry: {
                    type: "Polygon",
                    projection: "EPSG:3857",
                    coordinates: [[[1, 2], [2, 3], [3, 4], [1, 2]]]
                }
            },
            crossLayerFilter: {
                operation: "INTERSECTS",
                attribute: "the_geom",
                enabledAreaOfInterest: true,
                collectGeometries: {
                    queryCollection: {
                        typeName: "highway_shields",
                        geometryName: "the_geom",
                        filterFields: [{
                            groupId: 1,
                            attribute: "speed",
                            operator: "=",
                            value: "1",
                            type: "string"
                        }],
                        groupFields: [{id: 1, index: 0, logic: "OR"}]
                    }
                }
            }
        };
        const result = toCQLFilter(filterObj);
        expect(result).toExist();
        expect(result).toContain('("speed"=\'\'1\'\')');
        expect(result).toContain('INTERSECTS("the_geom",SRID=3857;Polygon((1 2, 2 3, 3 4, 1 2)))');
        expect(result).toContain('AND');
    });
    it('toCQLFilter with crossLayerFilter and area of interest disabled', () => {
        const filterObj = {
            spatialField: {
                attribute: "the_geom",
                operation: "INTERSECTS",
                geometry: {
                    type: "Polygon",
                    projection: "EPSG:3857",
                    coordinates: [[[1, 2], [2, 3], [3, 4], [1, 2]]]
                }
            },
            crossLayerFilter: {
                operation: "INTERSECTS",
                attribute: "the_geom",
                enabledAreaOfInterest: false,
                collectGeometries: {
                    queryCollection: {
                        typeName: "highway_shields",
                        geometryName: "the_geom",
                        filterFields: [{
                            groupId: 1,
                            attribute: "speed",
                            operator: "=",
                            value: "1",
                            type: "string"
                        }],
                        groupFields: [{id: 1, index: 0, logic: "OR"}]
                    }
                }
            }
        };
        const result = toCQLFilter(filterObj);
        expect(result).toExist();
        expect(result).toBe("(INTERSECTS(\"the_geom\",SRID=3857;Polygon((1 2, 2 3, 3 4, 1 2)))) AND (INTERSECTS(the_geom,collectGeometries(queryCollection('highway_shields', 'the_geom','(\"speed\"=''1'')'))))");
    });
    it('setupCrossLayerFilterDefaults sets enabledAreaOfInterest to true by default', () => {
        const crossLayerFilter = {
            collectGeometries: {
                queryCollection: {
                    typeName: "test",
                    geometryName: "geom",
                    filterFields: [],
                    groupFields: [{id: 1, index: 0, logic: "OR"}]
                }
            }
        };
        const result = setupCrossLayerFilterDefaults(crossLayerFilter);
        expect(result).toExist();
        expect(result.enabledAreaOfInterest).toBe(true);
    });
    it('setupCrossLayerFilterDefaults preserves existing enabledAreaOfInterest', () => {
        const crossLayerFilter = {
            enabledAreaOfInterest: false,
            collectGeometries: {
                queryCollection: {
                    typeName: "test",
                    geometryName: "geom",
                    filterFields: [],
                    groupFields: [{id: 1, index: 0, logic: "OR"}]
                }
            }
        };
        const result = setupCrossLayerFilterDefaults(crossLayerFilter);
        expect(result).toExist();
        expect(result.enabledAreaOfInterest).toBe(false);
    });
    it('compose filterFilds', () => {
        const filterA = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                },
                {
                    "id": 2,
                    "logic": "OR",
                    "groupId": 1,
                    "index": 1
                }
            ],
            filters: [{format: 'cql', body: "STATE_FIPS = '01'"}],
            "filterFields": [
                {
                    "rowId": 1545411885028,
                    "groupId": 1,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Alabama",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                },
                {
                    "rowId": 1545411894600,
                    "groupId": 2,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Arizona",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                }]
        };
        const filterB = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                },
                {
                    "id": 2,
                    "logic": "OR",
                    "groupId": 1,
                    "index": 1
                }
            ],
            filters: [{format: 'cql', body: "STATE_NAME = 'Illinois'"}],
            "filterFields": [
                {
                    "rowId": 15454118,
                    "groupId": 1,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Alabama",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                },
                {
                    "rowId": 1545411894,
                    "groupId": 2,
                    "attribute": "STATE_NAME",
                    "operator": "=",
                    "value": "Arizona",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                }]
        };
        const filter = composeAttributeFilters([filterA, filterB]);
        expect(filter).toExist();
        expect(filter.groupFields.length).toBe(5);
        expect(filter.groupFields[0].logic).toBe("AND");
        expect(filter.groupFields[1].groupId).toBe(filter.groupFields[0].id);
        expect(filter.groupFields[2].groupId).toBe(filter.groupFields[1].id);
        expect(filter.groupFields[3].groupId).toBe(filter.groupFields[0].id);
        expect(filter.groupFields[4].groupId).toBe(filter.groupFields[3].id);
        expect(filter.filterFields.length).toBe(4);
        expect(filter.filterFields[0].groupId).toBe(filter.groupFields[1].id);
        expect(filter.filterFields[1].groupId).toBe(filter.groupFields[2].id);
        expect(filter.filterFields[2].groupId).toBe(filter.groupFields[3].id);
        expect(filter.filterFields[3].groupId).toBe(filter.groupFields[4].id);
        expect(filter.filters.length).toBe(2);
        expect(filter.filters[0].body).toBe("STATE_FIPS = '01'");
        expect(filter.filters[1].body).toBe("STATE_NAME = 'Illinois'");
    });
    it('check CQL filter when logic is NOR', () => {
        const filterObject = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "NOR",
                    "index": 0
                },
                {
                    "id": 1573134118982,
                    "logic": "NOR",
                    "groupId": 1,
                    "index": 1
                }
            ],
            "filterFields": [
                {
                    "rowId": 1573131371566,
                    "groupId": 1,
                    "attribute": "STATE_NAME",
                    "operator": "like",
                    "value": "Ar",
                    "type": "string",
                    "fieldOptions": {
                        "valuesCount": 6,
                        "currentPage": 1
                    },
                    "exception": null,
                    "openAutocompleteMenu": false,
                    "loading": false,
                    "options": {
                        "STATE_NAME": []
                    }
                },
                {
                    "rowId": 1573131515197,
                    "groupId": 1,
                    "attribute": "PERSONS",
                    "operator": "<",
                    "value": 1000000,
                    "type": "number",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null
                },
                {
                    "rowId": 1573134121577,
                    "groupId": 1573134118982,
                    "attribute": "LAND_KM",
                    "operator": "<",
                    "value": 5000,
                    "type": "number",
                    "fieldOptions": {
                        "valuesCount": 0,
                        "currentPage": 1
                    },
                    "exception": null
                }
            ]
        };
        const filter = toCQLFilter(filterObject);
        expect(filter).toBe(`(NOT ("STATE_NAME" LIKE '%Ar%') AND NOT ("PERSONS" < '1000000') AND NOT (NOT ("LAND_KM" < '5000')))`);
    });
    it('toOGCFilterParts with spatialField array', () => {
        const filterObj = {
            filterFields: [],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            spatialField: [{
                attribute: "the_geom",
                geometry: {
                    coordinates: [[1, 1], [3, 2]],
                    projection: "EPSG:4326",
                    type: "Point"
                },
                operation: "INTERSECTS"
            }, {
                attribute: "the_geom",
                geometry: {
                    coordinates: [[2, 2], [4, 1]],
                    projection: "EPSG:4326",
                    type: "Point"
                },
                operation: "INTERSECTS"
            }]
        };

        const parts = toOGCFilterParts(filterObj, "1.1.0", "ogc");

        const point1OGC = '<ogc:Intersects>' +
            '<ogc:PropertyName>the_geom</ogc:PropertyName>' +
            '<gml:Point srsDimension="2" srsName="EPSG:4326">' +
            '<gml:pos>1,1 3,2</gml:pos>' +
            '</gml:Point></ogc:Intersects>';
        const point2OGC = '<ogc:Intersects>' +
            '<ogc:PropertyName>the_geom</ogc:PropertyName>' +
            '<gml:Point srsDimension="2" srsName="EPSG:4326">' +
            '<gml:pos>2,2 4,1</gml:pos>' +
            '</gml:Point></ogc:Intersects>';

        expect(parts).toExist();
        expect(parts.length).toBe(1);
        expect(parts[0]).toBe('<ogc:And>' + point1OGC + point2OGC + '</ogc:And>');
    });
    it('toOGCFilterParts returns also filters from filter objects', () => {
        const filters = toOGCFilterParts({
            spatialField: [{
                attribute: "the_geom",
                geometry: {
                    coordinates: [[2, 2], [4, 1]],
                    projection: "EPSG:4326",
                    type: "Point"
                },
                operation: "INTERSECTS"
            }],
            filterFields: [{
                attribute: "name",
                operator: "=",
                value: "test"
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            filters: [{
                format: "cql",
                body: "name = 'test'"
            }]
        }, "1.1.0", "ogc");
        expect(filters).toExist();
        expect(filters.length).toBe(2);
        expect(filters[0]).toBe('<ogc:Intersects><ogc:PropertyName>the_geom</ogc:PropertyName><gml:Point srsDimension="2" srsName="EPSG:4326"><gml:pos>2,2 4,1</gml:pos></gml:Point></ogc:Intersects>');
        expect(filters[1]).toBe('<ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>test</ogc:Literal></ogc:PropertyIsEqualTo>');
    });
    it('toOGCFilter with filters array', () => {
        const query = toOGCFilter("test", {
            filterFields: [{
                groupId: 1,
                attribute: "attribute1",
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: "value1"
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            filters: [{
                format: "cql",
                body: "prop = 'test'"
            }]
        }, "1.1.0", "ogc");
        expect(query).toExist();
        // toOGCFilter returns an entire WFS, wrapping into the `<ogc:Filter>` tag the filters. We have to extract the filter part
        const filterPart = query.split('<ogc:Filter>')[1].split('</ogc:Filter>')[0];
        expect(filterPart).toEqual(
            '<ogc:And>' +
                '<ogc:PropertyIsEqualTo>' +
                    '<ogc:PropertyName>attribute1</ogc:PropertyName>' +
                    '<ogc:Literal>value1</ogc:Literal>' +
                '</ogc:PropertyIsEqualTo>' +
                '<ogc:PropertyIsEqualTo>' +
                    '<ogc:PropertyName>prop</ogc:PropertyName>' +
                    '<ogc:Literal>test</ogc:Literal>' +
                '</ogc:PropertyIsEqualTo>' +
            '</ogc:And>'
        );
    });
    it('toCQLFilter includes also filters', () => {
        const filters = toCQLFilter({
            spatialField: [{
                attribute: "the_geom",
                geometry: {
                    coordinates: [[2, 2], [4, 1]],
                    projection: "EPSG:4326",
                    type: "Point"
                },
                operation: "INTERSECTS"
            }],
            filterFields: [{
                attribute: "name",
                operator: "=",
                value: "test"
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            filters: [{
                format: "cql",
                body: "name = 'test'"
            }]
        });
        expect(filters).toExist();
        expect(filters).toBe('(INTERSECTS("the_geom",SRID=4326;Point(2,2 4,1))) AND (name = \'test\')');
    });

    it('Check if toOGCFilter bbox overrides with spatialField array', () => {
        const filterObj = {
            featureTypeName: 'feature',
            filterFields: [],
            filterType: 'OGC',
            groupFields: [{id: 1, index: 0, logic: 'OR'}],
            hits: false,
            ogcVersion: '1.1.0',
            pagination: {
                maxFeatures: 20,
                startIndex: 0
            },
            sortOptions: null,
            spatialField: [{
                attribute: 'the_geom',
                geometry: {
                    center: [174.19921875, 24.04052578726085],
                    coordinates: [
                        [[[-180, -10.228437266155943], [-180, 58.309488840677645], [-125.33203125, 58.309488840677645], [-125.33203125, -10.228437266155943], [-180, -10.228437266155943]]],
                        [[[113.73046875, -10.228437266155943], [113.73046875, 58.309488840677645], [180, 58.309488840677645], [180, -10.228437266155943], [113.73046875, -10.228437266155943]]]
                    ],
                    extent: [
                        [-180, 23.200960808078566, -134.47265625, 54.39335222384589],
                        [160.400390625, 23.200960808078566, 180, 54.39335222384589]
                    ],
                    projection: 'EPSG:4326',
                    radius: 0,
                    type: 'MultiPolygon'
                },
                method: 'Viewport',
                operation: 'BBOX'
            }, {
                attribute: "the_geom",
                geometry: {
                    coordinates: [[1, 1], [3, 2]],
                    projection: "EPSG:4326",
                    type: "Point"
                },
                operation: "INTERSECTS"
            }, {
                attribute: "the_geom",
                geometry: {
                    coordinates: [[2, 2], [4, 1]],
                    projection: "EPSG:4326",
                    type: "Point"
                },
                operation: "INTERSECTS"
            }]
        };

        const expected = '<wfs:GetFeature ' +
          'startIndex="0" ' +
          'maxFeatures="20" ' +
          'service="WFS" ' +
          'version="1.1.0" ' +
          'xmlns:gml="http://www.opengis.net/gml" ' +
          'xmlns:wfs="http://www.opengis.net/wfs" ' +
          'xmlns:ogc="http://www.opengis.net/ogc" ' +
          'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
          'xsi:schemaLocation="http://www.opengis.net/wfs http://schemas.opengis.net/wfs/1.1.0/wfs.xsd">' +
          '<wfs:Query typeName="feature" srsName="EPSG:4326">' +
            '<ogc:Filter>' +
              '<ogc:Or>' +
                '<ogc:BBOX>' +
                  '<ogc:PropertyName>the_geom</ogc:PropertyName>' +
                  '<gml:Envelope srsName="EPSG:4326">' +
                    '<gml:lowerCorner>-180 23.200960808078566</gml:lowerCorner>' +
                    '<gml:upperCorner>-134.47265625 54.39335222384589</gml:upperCorner>' +
                  '</gml:Envelope>' +
                '</ogc:BBOX>' +
                '<ogc:BBOX>' +
                  '<ogc:PropertyName>the_geom</ogc:PropertyName>' +
                  '<gml:Envelope srsName="EPSG:4326">' +
                    '<gml:lowerCorner>160.400390625 23.200960808078566</gml:lowerCorner>' +
                    '<gml:upperCorner>180 54.39335222384589</gml:upperCorner>' +
                  '</gml:Envelope>' +
                '</ogc:BBOX>' +
              '</ogc:Or>' +
            '</ogc:Filter>' +
          '</wfs:Query>' +
        '</wfs:GetFeature>';

        expect(toOGCFilter(filterObj.featureTypeName, filterObj, filterObj.ogcVersion, filterObj.sortOptions, filterObj.hits)).toEqual(expected);
    });
    it('Calculate CQL filter with spatialField array', () => {
        let filterObj = {
            filterFields: [{
                groupId: 1,
                attribute: "attribute1",
                exception: null,
                operator: "=",
                rowId: "1",
                type: "list",
                value: "value1"
            }],
            groupFields: [{
                id: 1,
                index: 0,
                logic: "OR"
            }],
            spatialField: [{
                groupId: 1,
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [[
                        [1, 2],
                        [2, 3],
                        [3, 4]
                    ]],
                    extent: [
                        1, 2, 3
                    ],
                    projection: "EPSG:4326",
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }, {
                groupId: 1,
                attribute: "the_geom",
                geometry: {
                    center: [1, 1],
                    coordinates: [[
                        [1, 2],
                        [2, 3],
                        [3, 4],
                        [4, 5],
                        [5, 6]
                    ]],
                    extent: [
                        1, 2, 3, 4, 5
                    ],
                    projection: "EPSG:4326",
                    radius: 1,
                    type: "Polygon"
                },
                method: "BBOX",
                operation: "INTERSECTS"
            }]
        };

        let filter = toCQLFilter(filterObj);
        expect(filter).toExist();
        expect(filter).toBe("(\"attribute1\"='value1') AND " +
            "(INTERSECTS(\"the_geom\",SRID=4326;Polygon((1 2, 2 3, 3 4, 1 2))) AND INTERSECTS(\"the_geom\",SRID=4326;Polygon((1 2, 2 3, 3 4, 4 5, 5 6, 1 2))))");
    });
    it('ogcArrayField', () => {
        const attribute = "array_field";
        const operator = "contains";
        const value = "1234";
        const nsplaceholder = "ogc";
        let filter = ogcArrayField(attribute, operator, value, nsplaceholder);
        expect(filter).toEqual(`<${nsplaceholder}:PropertyIsEqualTo>
                <${nsplaceholder}:Function name="InArray">
                    <${nsplaceholder}:Literal>${value}</${nsplaceholder}:Literal>
                    <${nsplaceholder}:PropertyName>${attribute}</${nsplaceholder}:PropertyName>
                </${nsplaceholder}:Function>
                <${nsplaceholder}:Literal>true</${nsplaceholder}:Literal>
            </${nsplaceholder}:PropertyIsEqualTo>`);

        filter = ogcArrayField(attribute, operator, "", nsplaceholder);
        expect(filter).toEqual("");
        filter = ogcArrayField(attribute, "<", "val", nsplaceholder);
        expect(filter).toEqual("");
    });
    it('processOGCSimpleFilterField', () => {
        const attribute = "array_field";
        const operator = "contains";
        const values = "1234";
        const nsplaceholder = "ogc";
        const type = "array";
        const groupId = 1;

        let field = {
            groupId,
            attribute,
            type,
            operator,
            values
        };
        let filter = processOGCSimpleFilterField(field, nsplaceholder);
        expect(filter).toEqual(`<${nsplaceholder}:PropertyIsEqualTo>
                <${nsplaceholder}:Function name="InArray">
                    <${nsplaceholder}:Literal>${values}</${nsplaceholder}:Literal>
                    <${nsplaceholder}:PropertyName>${attribute}</${nsplaceholder}:PropertyName>
                </${nsplaceholder}:Function>
                <${nsplaceholder}:Literal>true</${nsplaceholder}:Literal>
            </${nsplaceholder}:PropertyIsEqualTo>`);
        field = {
            groupId,
            attribute,
            type,
            operator: "<",
            values
        };
        filter = processOGCSimpleFilterField(field, nsplaceholder);
        expect(filter).toEqual("");
    });
    it('processOGCFilterFields', () => {
        const group = {id: 1};
        const attribute = "array_field";
        const operator = "contains";
        const value = "1234";
        const nsplaceholder = "ogc";
        const type = "array";
        const groupId = 1;
        let objFilter = {
            filterFields: [{
                groupId,
                attribute,
                type,
                operator,
                value
            }]
        };
        let filter = processOGCFilterFields(group, objFilter, nsplaceholder);
        expect(filter).toEqual(`<${nsplaceholder}:PropertyIsEqualTo>
                <${nsplaceholder}:Function name="InArray">
                    <${nsplaceholder}:Literal>${value}</${nsplaceholder}:Literal>
                    <${nsplaceholder}:PropertyName>${attribute}</${nsplaceholder}:PropertyName>
                </${nsplaceholder}:Function>
                <${nsplaceholder}:Literal>true</${nsplaceholder}:Literal>
            </${nsplaceholder}:PropertyIsEqualTo>`);
        objFilter = {
            filterFields: [{
                groupId: 1
            }]
        };
        filter = processOGCFilterFields(group, objFilter, nsplaceholder);
        expect(filter).toEqual("");

    });
    it('cqlArrayField', () => {
        const attribute = "array_field";
        const operator = "contains";
        const value = "1234";
        let filter = cqlArrayField(attribute, operator, value);
        expect(filter).toEqual(`InArray(${value},${attribute})=true`);

        filter = cqlArrayField(attribute, "<", value);
        expect(filter).toEqual("");
    });
    it('processCQLFilterFields', () => {
        const group = {id: 1};

        const attribute = "array_field";
        const operator = "contains";
        const value = "1234";
        const type = "array";
        const groupId = 1;
        let objFilter = {
            filterFields: [{
                groupId,
                attribute,
                type,
                operator,
                value
            }]
        };
        let filter = processCQLFilterFields(group, objFilter);
        expect(filter).toEqual(`InArray(${value},${attribute})=true`);
        objFilter = {
            filterFields: [{
                groupId: 1
            }]
        };
        filter = processCQLFilterFields(group, objFilter);
        expect(filter).toEqual("");
        // test one operator
        expect(processCQLFilterFields(group, {
            filterFields: [{
                groupId: 1,
                attribute: "test",
                type: "string",
                operator: "=",
                value: "test"
            }]
        })).toEqual(`"test"='test'`);
        // test is null
        expect(processCQLFilterFields(group, {
            filterFields: [{
                groupId: 1,
                attribute: "test",
                type: "string",
                operator: "isNull"
            }]
        })).toEqual(`isNull("test")=true`);

    });

    it('wrapIfNoWildcards', () => {
        const testCases = [
            // True if no unescaped wildcards
            ["testString", true],
            ["*testString", false],
            ["!*testString", true],
            ["!*test.String", false],
            ["!te*st!.String", false],
            ["!te!*st!.String*", false],
            ["!te!*st!.String!*", true],
            ["*!te!*st!.String!*", false],
            ["!*!te!**st!.String!*", false]
        ];
        testCases.forEach(([value, expected]) => {
            expect(wrapIfNoWildcards(value)).toBe(expected);
        });
    });
    it('mergeFiltersToOGC', () => {
        let ogcVersion = "1.0.0";
        let filterObj = {
            featureTypeName: "test",
            groupFields: [{id: 1, logic: "OR", index: 0}],
            filterFields: [],
            spatialField: {
                method: "BBOX",
                operation: "INTERSECTS",
                geometry: {
                    id: "some_id",
                    type: "Polygon",
                    extent: [-189291.52323397118, 6127042.8962688595, -189157.75843447214, 6127162.329125555],
                    center: [-189224.64083422167, 6127102.612697207],
                    coordinates: [[[-189291.52323397118, 6127162.329125555], [-189291.52323397118, 6127042.8962688595], [-189157.75843447214, 6127042.8962688595], [-189157.75843447214, 6127162.329125555], [-189291.52323397118, 6127162.329125555]]],
                    style: {},
                    projection: "EPSG:3857"
                },
                attribute: "shape"
            },
            pagination: { startIndex: 0, maxFeatures: 20 },
            filterType: "OGC",
            ogcVersion,
            sortOptions: null,
            crossLayerFilter: null,
            hits: false
        };
        let filter = mergeFiltersToOGC({
            ogcVersion,
            addXmlnsToRoot: true,
            xmlnsToAdd: ['xmlns:ogc="http://www.opengis.net/ogc"', 'xmlns:gml="http://www.opengis.net/gml"']
        }, undefined, filterObj);
        let expectedFilter = '<ogc:Filter xmlns:ogc="http://www.opengis.net/ogc" xmlns:gml="http://www.opengis.net/gml"><ogc:Intersects><ogc:PropertyName>shape</ogc:PropertyName><gml:Polygon srsName="EPSG:3857"><gml:outerBoundaryIs><gml:LinearRing><gml:coordinates>-189291.52323397118,6127162.329125555 -189291.52323397118,6127042.8962688595 -189157.75843447214,6127042.8962688595 -189157.75843447214,6127162.329125555 -189291.52323397118,6127162.329125555</gml:coordinates></gml:LinearRing></gml:outerBoundaryIs></gml:Polygon></ogc:Intersects></ogc:Filter>';
        expect(filter).toEqual(expectedFilter);

        // ogcVersion - 1.1.0
        ogcVersion = '1.1.0';
        filter = mergeFiltersToOGC({
            ogcVersion,
            addXmlnsToRoot: true,
            xmlnsToAdd: ['xmlns:ogc="http://www.opengis.net/ogc"', 'xmlns:gml="http://www.opengis.net/gml"']
        }, undefined, {...filterObj, ogcVersion});
        expectedFilter = '<ogc:Filter xmlns:ogc="http://www.opengis.net/ogc" xmlns:gml="http://www.opengis.net/gml"><ogc:Intersects><ogc:PropertyName>shape</ogc:PropertyName><gml:Polygon srsName="EPSG:3857"><gml:exterior><gml:LinearRing><gml:posList>-189291.52323397118 6127162.329125555 -189291.52323397118 6127042.8962688595 -189157.75843447214 6127042.8962688595 -189157.75843447214 6127162.329125555 -189291.52323397118 6127162.329125555</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></ogc:Intersects></ogc:Filter>';
        expect(filter).toEqual(expectedFilter);

        // ogcVersion - 2.0 and 2.0.0 produce the same FES 2.0 filter
        expectedFilter = '<fes:Filter xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2"><fes:Intersects><fes:ValueReference>shape</fes:ValueReference><gml:Polygon gml:id="ID" srsName="EPSG:3857"><gml:exterior><gml:LinearRing><gml:posList>-189291.52323397118 6127162.329125555 -189291.52323397118 6127042.8962688595 -189157.75843447214 6127042.8962688595 -189157.75843447214 6127162.329125555 -189291.52323397118 6127162.329125555</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></fes:Intersects></fes:Filter>';
        ['2.0', '2.0.0'].forEach((version) => {
            filter = mergeFiltersToOGC({
                ogcVersion: version,
                addXmlnsToRoot: true,
                xmlnsToAdd: ['xmlns:fes="http://www.opengis.net/fes/2.0"', 'xmlns:gml="http://www.opengis.net/gml/3.2"']
            }, undefined, {...filterObj, ogcVersion: version});
            expect(filter.replace(/gml:id="ms-[a-z0-9]+-\d+"/, 'gml:id="ID"')).toEqual(expectedFilter);
        });
        const args = [{
            "ogcVersion": "1.1.0"
        }, "P1 = 'V1' AND P2 = 'V2' OR P1 = 'V3' AND P2 = 'V4'", undefined, {
            "featureTypeName": "cgd:GEO_FEATURE",
            "filterType": "OGC",
            "ogcVersion": "1.1.0",
            "pagination": {
                "startIndex": 0,
                "maxFeatures": 20
            }
        }];
        expect(mergeFiltersToOGC(...args)).toEqual(`<ogc:Filter><ogc:Or><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>P1</ogc:PropertyName><ogc:Literal>V1</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>P2</ogc:PropertyName><ogc:Literal>V2</ogc:Literal></ogc:PropertyIsEqualTo></ogc:And><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>P1</ogc:PropertyName><ogc:Literal>V3</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>P2</ogc:PropertyName><ogc:Literal>V4</ogc:Literal></ogc:PropertyIsEqualTo></ogc:And></ogc:Or></ogc:Filter>`);

    });
    // sub function to convert filters from other formats
    describe('sub function to convert filters from other formats', () => {
        const TESTS = [
            {
                filters: [],
                ogc: '',
                cql: ''
            }, {
                filters: [{
                    format: 'cql',
                    body: 'prop = 1'
                }],
                ogc: '<ogc:PropertyIsEqualTo><ogc:PropertyName>prop</ogc:PropertyName><ogc:Literal>1</ogc:Literal></ogc:PropertyIsEqualTo>',
                cql: 'prop = 1'
            }, {
                filters: [{
                    format: 'cql',
                    body: 'prop = 1'
                }, {
                    format: 'cql',
                    body: 'prop = 2'
                }],
                ogc: [
                    '<ogc:PropertyIsEqualTo><ogc:PropertyName>prop</ogc:PropertyName><ogc:Literal>1</ogc:Literal></ogc:PropertyIsEqualTo>',
                    '<ogc:PropertyIsEqualTo><ogc:PropertyName>prop</ogc:PropertyName><ogc:Literal>2</ogc:Literal></ogc:PropertyIsEqualTo>'
                ],
                cql: ['prop = 1', 'prop = 2']
            },
            {
                filters: [{format: 'logic', logic: 'AND', filters: []}],
                ogc: '', // not needed to produce this but it is the result
                cql: ''
            }, {
                filters: [{format: 'logic', logic: 'OR', filters: []}],
                ogc: '', // not needed to produce this but it is the result
                cql: ''
            }
        ];
        it('convertFiltersToOGC', () => {
            TESTS.forEach((test) => {
                const ogc = convertFiltersToOGC(test.filters, {nsplaceholder: 'ogc'});
                expect(ogc).toEqual(test.ogc);
            });
        });
        it('convertFiltersToCQL', () => {
            TESTS.forEach((test) => {
                const cql = convertFiltersToCQL(test.filters);
                expect(cql).toEqual(test.cql);
            });
        });
    });
    it('isFilterEmpty', () => {
        expect(isFilterEmpty({
            filterFields: [],
            spatialField: {},
            crossLayerFilter: {},
            filters: []
        })).toBe(true);
        expect(isFilterEmpty({
            filterFields: [{value: 1}],
            spatialField: {},
            crossLayerFilter: {},
            filters: []
        })).toBe(false);
        expect(isFilterEmpty({
            filterFields: [{value: 1}],
            spatialField: {geometry: {type: 'Point', coordinates: [1, 2]}},
            crossLayerFilter: {},
            filters: []
        })).toBe(false);
        expect(isFilterEmpty({
            filterFields: [],
            spatialField: {},
            crossLayerFilter: {attribute: 'attr', operation: 'op'},
            filters: []
        })).toBe(false);
        expect(isFilterEmpty({
            filterFields: [],
            spatialField: {},
            crossLayerFilter: {},
            filters: [{format: 'logic', logic: 'AND', filters: []}]
        })).toBe(false);
        expect(isFilterEmpty({
            filterFields: [{operator: "isNull"}],
            spatialField: {},
            crossLayerFilter: {},
            filters: []
        })).toBe(false);
        expect(isFilterEmpty({ spatialField: { geometry: {} } })).toBe(false);
    });
    // for wms
    it('test updateLayerLegendFilter for wms, simple filter', () => {
        const layerFilterObj = {};
        const lgegendFilter = "[FIELD1 = 'Value' AND FIELD2 > '1256']";
        const updatedFilterObj = updateLayerLegendFilter(layerFilterObj, lgegendFilter);
        expect(updatedFilterObj).toBeTruthy();
        expect(updatedFilterObj.filters.length).toEqual(1);
        expect(updatedFilterObj.filters.filter(i => i.id === INTERACTIVE_LEGEND_ID)?.length).toEqual(1);
        expect(updatedFilterObj.filters.find(i => i.id === INTERACTIVE_LEGEND_ID).filters.length).toEqual(1);
    });
    it('test updateLayerLegendFilter for wms, apply multi legend filter', () => {
        const layerFilterObj = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                }
            ],
            "filterFields": [],
            "attributePanelExpanded": true,
            "spatialPanelExpanded": true,
            "crossLayerExpanded": true,
            "crossLayerFilter": {
                "attribute": "the_geom"
            },
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "filters": [
                {
                    "id": INTERACTIVE_LEGEND_ID,
                    "format": "logic",
                    "version": "1.0.0",
                    "logic": "OR",
                    "filters": [
                        {
                            "format": "cql",
                            "version": "1.0.0",
                            "body": "FIELD_01 >= '2500' AND FIELD_01 < '7000'",
                            "id": "[FIELD_01 >= '2500' AND FIELD_01 < '7000']"
                        }
                    ]
                }
            ]
        };
        const lgegendFilter = "[FIELD_01 >= '13000' AND FIELD_01 < '14500']";
        const updatedFilterObj = updateLayerLegendFilter(layerFilterObj, lgegendFilter);
        expect(updatedFilterObj).toBeTruthy();
        expect(updatedFilterObj.filters.length).toEqual(1);
        expect(updatedFilterObj.filters.filter(i => i.id === INTERACTIVE_LEGEND_ID)?.length).toEqual(1);
        expect(updatedFilterObj.filters.find(i => i.id === INTERACTIVE_LEGEND_ID).filters.length).toEqual(2);
    });
    it('test reset legend filter using updateLayerLegendFilter', () => {
        const layerFilterObj = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                }
            ],
            "filterFields": [],
            "attributePanelExpanded": true,
            "spatialPanelExpanded": true,
            "crossLayerExpanded": true,
            "crossLayerFilter": {
                "attribute": "the_geom"
            },
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "filters": [
                {
                    "id": INTERACTIVE_LEGEND_ID,
                    "format": "logic",
                    "version": "1.0.0",
                    "logic": "OR",
                    "filters": [
                        {
                            "format": "cql",
                            "version": "1.0.0",
                            "body": "FIELD_01 >= '2500' AND FIELD_01 < '7000'",
                            "id": "[FIELD_01 >= '2500' AND FIELD_01 < '7000']"
                        },
                        {
                            "format": "cql",
                            "version": "1.0.0",
                            "body": "FIELD_01 >= '13000' AND FIELD_01 < '14500'",
                            "id": "[FIELD_01 >= '13000' AND FIELD_01 < '14500']"
                        }
                    ]
                }
            ]
        };
        const updatedFilterObj = updateLayerLegendFilter(layerFilterObj);
        // check if there is no any filters --> updatedFilterObj will be undefined
        expect(updatedFilterObj).toBeFalsy();
    });
    it('test resetLayerLegendFilter in case change wms style', () => {
        const layerFilterObj = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                }
            ],
            "filterFields": [],
            "attributePanelExpanded": true,
            "spatialPanelExpanded": true,
            "crossLayerExpanded": true,
            "crossLayerFilter": {
                "attribute": "the_geom"
            },
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "filters": [
                {
                    "id": INTERACTIVE_LEGEND_ID,
                    "format": "logic",
                    "version": "1.0.0",
                    "logic": "OR",
                    "filters": [
                        {
                            "format": "cql",
                            "version": "1.0.0",
                            "body": "FIELD_01 >= '2500' AND FIELD_01 < '7000'",
                            "id": "[FIELD_01 >= '2500' AND FIELD_01 < '7000']"
                        },
                        {
                            "format": "cql",
                            "version": "1.0.0",
                            "body": "FIELD_01 >= '13000' AND FIELD_01 < '14500'",
                            "id": "[FIELD_01 >= '13000' AND FIELD_01 < '14500']"
                        }
                    ]
                }
            ]
        };
        const layer = {
            enableInteractiveLegend: true,
            layerFilter: layerFilterObj,
            style: "style_01"
        };
        const updatedFilterObj = resetLayerLegendFilter(layer, 'style', 'style_02');
        // check if there is no any filters --> updatedFilterObj will be undefined
        expect(updatedFilterObj).toBeFalsy();
    });
    // for WFS
    it('test updateLayerWFSVectorLegendFilter for wfs, simple filter', () => {
        const layerFilterObj = {};
        const lgegendFilter = [
            "&&",
            ["==", "FIELD1", 'Value'],
            ["==", "FIELD2", '1256']
        ];
        const updatedFilterObj = updateLayerWFSVectorLegendFilter(layerFilterObj, lgegendFilter);
        expect(updatedFilterObj).toBeTruthy();
        expect(updatedFilterObj.filters.length).toEqual(1);
        expect(updatedFilterObj.filters.filter(i => i.id === INTERACTIVE_LEGEND_ID)?.length).toEqual(1);
        expect(updatedFilterObj.filters[0].filters[0].format).toEqual("geostyler");
        expect(updatedFilterObj.filters.find(i => i.id === INTERACTIVE_LEGEND_ID).filters.length).toEqual(1);
    });
    it('test updateLayerWFSVectorLegendFilter for wfs, apply multi legend filter', () => {
        const layerFilterObj = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                }
            ],
            "filterFields": [],
            "attributePanelExpanded": true,
            "spatialPanelExpanded": true,
            "crossLayerExpanded": true,
            "crossLayerFilter": {
                "attribute": "the_geom"
            },
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "filters": [
                {
                    "id": INTERACTIVE_LEGEND_ID,
                    "format": "logic",
                    "version": "1.0.0",
                    "logic": "OR",
                    "filters": [
                        {
                            "format": "geostyler",
                            "version": "1.0.0",
                            "body": ["&&", ['>=', 'FIELD_01', '2500'], ['<', 'FIELD_01', '7000']],
                            "id": "&&,>=,FIELD_01,2500,<,FIELD_01,7000"
                        }
                    ]
                }
            ]
        };
        const lgegendFilter = ["&&", ['>=', 'FIELD_01', '13000'], ['<', 'FIELD_01', '14500']];
        const updatedFilterObj = updateLayerLegendFilter(layerFilterObj, lgegendFilter);
        expect(updatedFilterObj).toBeTruthy();
        expect(updatedFilterObj.filters.length).toEqual(1);
        expect(updatedFilterObj.filters.filter(i => i.id === INTERACTIVE_LEGEND_ID)?.length).toEqual(1);
        expect(updatedFilterObj.filters.find(i => i.id === INTERACTIVE_LEGEND_ID).filters.length).toEqual(2);
    });
    it('test reset legend filter using updateLayerWFSVectorLegendFilter', () => {
        const layerFilterObj = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                }
            ],
            "filterFields": [],
            "attributePanelExpanded": true,
            "spatialPanelExpanded": true,
            "crossLayerExpanded": true,
            "crossLayerFilter": {
                "attribute": "the_geom"
            },
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "filters": [
                {
                    "id": INTERACTIVE_LEGEND_ID,
                    "format": "logic",
                    "version": "1.0.0",
                    "logic": "OR",
                    "filters": [
                        {
                            "format": "geostyler",
                            "version": "1.0.0",
                            "body": ["&&", ['>=', 'FIELD_01', '2500'], ['<', 'FIELD_01', '7000']],
                            "id": "&&,>=,FIELD_01,2500,<,FIELD_01,7000"
                        }
                    ]
                }
            ]
        };
        const updatedFilterObj = updateLayerWFSVectorLegendFilter(layerFilterObj);
        // check if there is no any filters --> updatedFilterObj will be undefined
        expect(updatedFilterObj).toBeFalsy();
    });
    it('test createVectorFeatureFilter for vector layers', () => {
        const layerFilterObj = {
            "groupFields": [
                {
                    "id": 1,
                    "logic": "OR",
                    "index": 0
                }
            ],
            "filterFields": [],
            "attributePanelExpanded": true,
            "spatialPanelExpanded": true,
            "crossLayerExpanded": true,
            "crossLayerFilter": {
                "attribute": "the_geom"
            },
            "spatialField": {
                "method": null,
                "operation": "INTERSECTS",
                "geometry": null,
                "attribute": "the_geom"
            },
            "filters": [
                {
                    "id": INTERACTIVE_LEGEND_ID,
                    "format": "logic",
                    "version": "1.0.0",
                    "logic": "OR",
                    "filters": [
                        {
                            "format": "geostyler",
                            "version": "1.0.0",
                            "body": ["&&", ['>=', 'FIELD_01', '2500'], ['<', 'FIELD_01', '7000']],
                            "id": "&&,>=,FIELD_01,2500,<,FIELD_01,7000"
                        }
                    ]
                }
            ]
        };
        const layerOptions = {
            enableInteractiveLegend: true,
            layerFilter: layerFilterObj,
            style: "style_01"
        };
        const filterFunction = createVectorFeatureFilter(layerOptions);
        const isFiltered1 = filterFunction({
            properties: {
                "FIELD_01": 2550        // matched with the filter rule
            }, geometry: {}
        });
        const isFiltered2 = filterFunction({
            properties: {
                "FIELD_01": 1500        // not matched the filter rule
            }, geometry: {}
        });
        expect(isFiltered1).toBeTruthy();
        expect(isFiltered2).toBeFalsy();
    });

    describe('processCQLFilterGroup', () => {
        it('skips empty groups', () => {
            const objFilter = {
                groupFields: [
                    { id: 'root', logic: 'AND' }
                ],
                filterFields: [{
                    groupId: 'root',
                    attribute: 'NAME',
                    type: 'string',
                    operator: '=',
                    value: 'Rome'
                }]
            };
            const result = processCQLFilterGroup(objFilter.groupFields[0], objFilter);
            expect(result).toBe("\"NAME\"='Rome'");
        });

        it('returns the non-empty group filters', () => {
            const objFilter = {
                groupFields: [
                    { id: 'root', logic: 'AND' },
                    { id: 'child1', logic: 'OR', groupId: 'root' }
                ],
                filterFields: [{
                    groupId: 'child1',
                    attribute: 'STATE',
                    type: 'string',
                    operator: '=',
                    value: 'IT'
                }]
            };
            const result = processCQLFilterGroup(objFilter.groupFields[0], objFilter);
            expect(result).toBe("(\"STATE\"='IT')");
        });

        it('combines multiple groups filters', () => {
            const objFilter = {
                groupFields: [
                    { id: 'root', logic: 'OR' },
                    { id: 'child1', logic: 'AND', groupId: 'root' },
                    { id: 'child2', logic: 'AND', groupId: 'root' }
                ],
                filterFields: [{
                    groupId: 'child1',
                    attribute: 'STATE',
                    type: 'string',
                    operator: '=',
                    value: 'IT'
                }, {
                    groupId: 'child2',
                    attribute: 'COUNTRY',
                    type: 'string',
                    operator: '=',
                    value: 'USA'
                }]
            };
            const result = processCQLFilterGroup(objFilter.groupFields[0], objFilter);
            expect(result).toBe("(\"STATE\"='IT') OR (\"COUNTRY\"='USA')");
        });

        it('wraps subgroup filters with NOT when it has NOR logic', () => {
            const objFilter = {
                groupFields: [
                    { id: 'root', logic: 'NOR' },
                    { id: 'child1', logic: 'AND', groupId: 'root' }
                ],
                filterFields: [{
                    groupId: 'child1',
                    attribute: 'STATE',
                    type: 'string',
                    operator: '=',
                    value: 'IT'
                }]
            };
            const result = processCQLFilterGroup(objFilter.groupFields[0], objFilter);
            expect(result).toBe("NOT (\"STATE\"='IT')");
        });
    });
    it('isFilterGlobal', () => {
        expect(isFilterGlobal({
            filterFields: [],
            spatialField: {},
            crossLayerFilter: {},
            filters: []
        })).toBe(false);
        expect(isFilterGlobal({
            filterFields: [{value: 1}],
            spatialField: {},
            crossLayerFilter: {},
            filters: []
        })).toBe(true);
        expect(isFilterGlobal({
            filterFields: [],
            spatialField: {geometry: {type: 'Point', coordinates: [1, 2]}},
            crossLayerFilter: {},
            filters: []
        })).toBe(true);
        expect(isFilterGlobal({
            filterFields: [],
            spatialField: {},
            crossLayerFilter: {attribute: 'attr', operation: 'op'},
            filters: []
        })).toBe(true);
        // only a filter applied from a widget, no global filter
        expect(isFilterGlobal({
            filterFields: [],
            spatialField: {},
            crossLayerFilter: {},
            filters: [{id: 'f1', appliedFromWidget: 'widget1'}]
        })).toBe(false);
        // a non widget filter in the filters array (e.g. interactive legend) counts as global
        expect(isFilterGlobal({
            filterFields: [],
            spatialField: {},
            crossLayerFilter: {},
            filters: [{id: 'interactiveLegend'}]
        })).toBe(true);
    });
    describe('isFilterGlobal', () => {
        it('should return false for empty filter object', () => {
            expect(isFilterGlobal()).toBe(false);
            expect(isFilterGlobal({})).toBe(false);
        });
        it('should return true if filterFields are not empty', () => {
            expect(isFilterGlobal({ filterFields: [{ value: 'test' }] })).toBe(true);
            expect(isFilterGlobal({ filterFields: [{ value: 0 }] })).toBe(true);
            expect(isFilterGlobal({ filterFields: [{ operator: 'isNull' }] })).toBe(true);
        });
        it('should return true if spatialField has geometry', () => {
            expect(isFilterGlobal({ spatialField: { geometry: {} } })).toBe(true);
        });
        it('should return true if crossLayerFilter has attribute and operation', () => {
            expect(isFilterGlobal({ crossLayerFilter: { attribute: 'test', operation: 'test' } })).toBe(true);
        });
        it('should return true if filters contain a global filter (not appliedFromWidget)', () => {
            expect(isFilterGlobal({ filters: [{}] })).toBe(true);
            expect(isFilterGlobal({ filters: [{ appliedFromWidget: 'w1' }, {}] })).toBe(true);
        });
        it('should return false if filters contain only widget filters', () => {
            expect(isFilterGlobal({ filters: [{ appliedFromWidget: 'w1' }] })).toBe(false);
        });
    });

    describe('getFilterWidgetIds', () => {
        it('should return empty array for empty filter object', () => {
            expect(getFilterWidgetIds()).toEqual([]);
            expect(getFilterWidgetIds({})).toEqual([]);
        });
        it('should return unique widget ids', () => {
            expect(getFilterWidgetIds({ filters: [{ appliedFromWidget: 'w1' }, { appliedFromWidget: 'w2' }, { appliedFromWidget: 'w1' }, {}] })).toEqual(['w1', 'w2']);
        });
    });

    describe('isFilterFromWidgetOnly', () => {
        it('should return false for empty filter object', () => {
            expect(isFilterFromWidgetOnly()).toBe(false);
            expect(isFilterFromWidgetOnly({})).toBe(false);
        });
        it('should return false if there is a global filter', () => {
            expect(isFilterFromWidgetOnly({ filterFields: [{ value: 'test' }], filters: [{ appliedFromWidget: 'w1' }] })).toBe(false);
        });
        it('should return true if there are only widget filters', () => {
            expect(isFilterFromWidgetOnly({ filters: [{ appliedFromWidget: 'w1' }] })).toBe(true);
            expect(isFilterFromWidgetOnly({ filters: [{ appliedFromWidget: 'w1' }, { appliedFromWidget: 'w2' }] })).toBe(true);
        });
    });
    it('a single BBOX extent is not wrapped in Or', () => {
        const bbox = (extent) => toOGCFilterParts({
            spatialField: { geometry: { extent, projection: 'EPSG:4326' }, method: 'BBOX', operation: 'BBOX' }
        }, '2.0.0', 'fes')[0];
        const single = bbox([[1, 2, 3, 4]]);
        expect(single.indexOf('<fes:BBOX>')).toBe(0);
        expect(single).toNotContain('<fes:Or>');
        expect(bbox([[1, 2, 3, 4], [5, 6, 7, 8]]).indexOf('<fes:Or><fes:BBOX>')).toBe(0);
    });

    describe('getCQLGeometryElement circle simplification', () => {
        const createRing = (sides, radius = 1000, cx = 1000000, cy = 5000000) => {
            const ring = Array.from({ length: sides }, (v, i) => {
                const angle = 2 * Math.PI * i / sides;
                return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
            });
            return [...ring, ring[0]];
        };
        const closedRing = createRing(100);
        const step = 1000 * CIRCLE_SAGITTA_RATIO * CQL_CIRCLE_PRECISION_SAGITTA_RATIO;
        const countVertices = (cql) => cql.substring(cql.indexOf('((') + 2, cql.indexOf('))')).split(', ');
        it('should keep the vertices of a Circle ring and only round their coordinates', () => {
            const simplified = roundCircleRingCoordinates(closedRing);
            expect(simplified.length).toBe(closedRing.length);
            expect(simplified[0]).toEqual(simplified[simplified.length - 1]);
            simplified.forEach(([x, y], i) => {
                expect(Math.abs(Number(x) - closedRing[i][0])).toBeLessThanOrEqualTo(step);
                expect(Math.abs(Number(y) - closedRing[i][1])).toBeLessThanOrEqualTo(step);
            });
        });
        it('should round the coordinates of a Circle ring to a tenth of the sagitta', () => {
            const decimalsOf = (value) => (value.split('.')[1] || '').length;
            roundCircleRingCoordinates(closedRing).forEach(([x, y]) => {
                expect(decimalsOf(x)).toBeLessThanOrEqualTo(1);
                expect(decimalsOf(y)).toBeLessThanOrEqualTo(1);
            });
            const degreesRing = createRing(100, 0.01, 0.0000001, 0.00000001);
            roundCircleRingCoordinates(degreesRing).forEach(([x, y]) => {
                expect(decimalsOf(x)).toBeLessThanOrEqualTo(6);
                expect(decimalsOf(y)).toBeLessThanOrEqualTo(6);
                expect(x.indexOf('e')).toBe(-1);
                expect(y.indexOf('e')).toBe(-1);
            });
        });
        it('should round a geodesic circle ring in EPSG:4326 within a tenth of the sagitta', () => {
            const radius = 1000;
            const ring = circular([146.9, -41.4], radius, calculateCircleSegments(radius)).getCoordinates()[0];
            const simplified = roundCircleRingCoordinates(ring);
            expect(simplified.length).toBe(ring.length);
            simplified.forEach(([x, y], i) => {
                expect((x.split('.')[1] || '').length).toBeLessThanOrEqualTo(6);
                expect((y.split('.')[1] || '').length).toBeLessThanOrEqualTo(6);
                expect(getDistance(ring[i], [Number(x), Number(y)])).toBeLessThanOrEqualTo(radius * CIRCLE_SAGITTA_RATIO * CQL_CIRCLE_PRECISION_SAGITTA_RATIO);
            });
            const cql = processCQLSpatialFilter({
                spatialField: {
                    method: 'Circle',
                    operation: 'INTERSECTS',
                    attribute: 'the_geom',
                    geometry: { type: 'Polygon', projection: 'EPSG:4326', coordinates: [ring] }
                }
            });
            expect(cql.indexOf('INTERSECTS("the_geom",SRID=4326;Polygon((')).toBe(0);
        });
        it('roundCircleRingCoordinates should produce shorter coordinates of a circle when converted to string', () => {
            // circle in EPSG:4326 with radius 0.02 degrees around Firenze
            const circle = {
                "type": "Feature",
                "properties": {},
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[
                        [11.2758136, 43.7695604],
                        [11.26995573562373, 43.78370253562373],
                        [11.2558136, 43.789560400000006],
                        [11.24167146437627, 43.78370253562373],
                        [11.2358136, 43.7695604],
                        [11.24167146437627, 43.755418264376274],
                        [11.2558136, 43.7495604],
                        [11.26995573562373, 43.755418264376274],
                        [11.2758136, 43.7695604]
                    ]]
                }
            };
            const ring = circle.geometry.coordinates[0];
            const normalized = roundCircleRingCoordinates(ring);
            expect(String(normalized).length < String(ring).length).toBe(true);
        });
        it('should not simplify a Polygon ring', () => {
            const cql = getCQLGeometryElement([closedRing], 'Polygon');
            expect(countVertices(cql).length).toBe(101);
        });
        it('should simplify the geometry of a Circle spatial filter in EPSG:3857', () => {
            const cql = processCQLSpatialFilter({
                spatialField: {
                    method: 'Circle',
                    operation: 'INTERSECTS',
                    attribute: 'the_geom',
                    geometry: { type: 'Polygon', projection: 'EPSG:3857', coordinates: [closedRing] }
                }
            });
            expect(cql.indexOf('INTERSECTS("the_geom",SRID=3857;Polygon((')).toBe(0);
            const vertices = countVertices(cql);
            expect(vertices.length).toBe(closedRing.length);
            vertices.forEach((vertex) => {
                vertex.split(' ').forEach((value) => {
                    expect((value.split('.')[1] || '').length).toBeLessThanOrEqualTo(1);
                });
            });
        });
    });
    it('mergeFiltersToOGC returns no filter when the filters have no condition', () => {
        const noValue = {
            groupFields: [{ id: 1, logic: 'OR', index: 0 }],
            filterFields: [{ attribute: 'day', groupId: 1, operator: '=', type: 'date', value: null, rowId: '1' }]
        };
        const withValue = {
            groupFields: [{ id: 1, logic: 'OR', index: 0 }],
            filterFields: [{ attribute: 'name', groupId: 1, operator: '=', type: 'string', value: 'Roma', rowId: '1' }]
        };
        expect(mergeFiltersToOGC({ ogcVersion: '2.0.0' }, noValue)).toBe('');
        expect(mergeFiltersToOGC({ ogcVersion: '1.1.0' }, noValue)).toBe('');
        expect(mergeFiltersToOGC({ ogcVersion: '2.0.0' }, noValue, withValue))
            .toBe('<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>');
    });
    it('toOGCFilter writes only the sort orders of the schema', () => {
        const order = (version, sortOrder) => toOGCFilter("topp:states", { filterFields: [], groupFields: [] }, version, { sortBy: "name", sortOrder }).match(/SortOrder>([^<]*)</)[1];
        ["1.1.0", "2.0.0"].forEach((version) => {
            expect(["ASC", "A", "NONE"].map((sortOrder) => order(version, sortOrder))).toEqual(["ASC", "ASC", "ASC"]);
            expect(["DESC", "D"].map((sortOrder) => order(version, sortOrder))).toEqual(["DESC", "DESC"]);
        });
    });
    describe('logic groups with a single condition', () => {
        const field = (value, groupId = 1) => ({ attribute: 'name', groupId, operator: '=', type: 'string', value, rowId: `${value}${groupId}` });
        const equals = (ns, value) => ns === 'fes'
            ? `<fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>${value}</fes:Literal></fes:PropertyIsEqualTo>`
            : `<ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>${value}</ogc:Literal></ogc:PropertyIsEqualTo>`;
        [['1.1.0', 'ogc'], ['2.0.0', 'fes']].forEach(([ogcVersion, ns]) => {
            it(`none of one condition is its negation, WFS ${ogcVersion}`, () => {
                const none = { groupFields: [{ id: 1, logic: 'NOR', index: 0 }], filterFields: [field('Roma')] };
                expect(mergeFiltersToOGC({ ogcVersion }, none)).toBe(`<${ns}:Filter><${ns}:Not>${equals(ns, 'Roma')}</${ns}:Not></${ns}:Filter>`);
            });
            it(`none of two conditions keeps the Or, WFS ${ogcVersion}`, () => {
                const none = { groupFields: [{ id: 1, logic: 'NOR', index: 0 }], filterFields: [field('Roma'), field('Milano')] };
                expect(mergeFiltersToOGC({ ogcVersion }, none)).toBe(`<${ns}:Filter><${ns}:Not><${ns}:Or>${equals(ns, 'Roma')}${equals(ns, 'Milano')}</${ns}:Or></${ns}:Not></${ns}:Filter>`);
            });
            it(`none of a sub group of two conditions has one Or, WFS ${ogcVersion}`, () => {
                const none = { groupFields: [{ id: 1, logic: 'NOR', index: 0 }, { id: 2, logic: 'OR', index: 0, groupId: 1 }], filterFields: [field('Roma', 2), field('Milano', 2)] };
                expect(mergeFiltersToOGC({ ogcVersion }, none)).toBe(`<${ns}:Filter><${ns}:Not><${ns}:Or>${equals(ns, 'Roma')}${equals(ns, 'Milano')}</${ns}:Or></${ns}:Not></${ns}:Filter>`);
            });
            it(`a logic filter skips its empty filters, WFS ${ogcVersion}`, () => {
                const cql = (body) => ({ format: 'cql', body });
                const logic = (name, filters) => ({ format: 'logic', logic: name, filters });
                expect(mergeFiltersToOGC({ ogcVersion }, { filters: [logic('AND', [cql("name = 'Roma'"), logic('OR', [])])] }))
                    .toBe(`<${ns}:Filter>${equals(ns, 'Roma')}</${ns}:Filter>`);
                expect(mergeFiltersToOGC({ ogcVersion }, { filters: [logic('AND', [logic('OR', [])])] })).toBe('');
                expect(mergeFiltersToOGC({ ogcVersion }, { filters: [logic('NOT', [cql("name = 'Roma'")])] }))
                    .toBe(`<${ns}:Filter><${ns}:Not>${equals(ns, 'Roma')}</${ns}:Not></${ns}:Filter>`);
            });
        });
        it('the same geometry in two merged filters gets different ids in WFS 2.0.0', () => {
            const spatial = { groupFields: [{ id: 1, logic: 'AND', index: 0 }], filterFields: [], spatialField: { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Point', projection: 'EPSG:4326', coordinates: [1, 2] } } };
            const ids = mergeFiltersToOGC({ ogcVersion: '2.0.0' }, spatial, JSON.parse(JSON.stringify(spatial))).match(/gml:id="[^"]+"/g);
            expect(ids.length).toBe(2);
            expect(ids[1]).toNotBe(ids[0]);
        });
    });
    describe('mergeFiltersToOGC writes logic operators only around two or more conditions', () => {
        const f = (attribute, operator, value, groupId = 1, type = 'string') => ({ attribute, operator, value, groupId, type, rowId: `${attribute}${operator}${value}${groupId}` });
        const g = (id, logic, groupId, index = 0) => ({ id, logic, index, ...(groupId && { groupId }) });
        const obj = (groupFields, filterFields, more = {}) => ({ groupFields, filterFields, ...more });
        const cases = [
            {
                name: 'single field, root OR',
                filters: [obj([g(1, 'OR')], [f('name', '=', 'Roma')])],
                ogc: '<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>'
            },
            {
                name: 'single field, root AND',
                filters: [obj([g(1, 'AND')], [f('name', '=', 'Roma')])],
                ogc: '<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>'
            },
            {
                name: 'two fields AND',
                filters: [obj([g(1, 'AND')], [f('category', '=', 'city'), f('population', '>', 600000, 1, 'number')])],
                ogc: '<ogc:Filter><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsGreaterThan><ogc:PropertyName>population</ogc:PropertyName><ogc:Literal>600000</ogc:Literal></ogc:PropertyIsGreaterThan></ogc:And></ogc:Filter>',
                fes: '<fes:Filter><fes:And><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsGreaterThan><fes:ValueReference>population</fes:ValueReference><fes:Literal>600000</fes:Literal></fes:PropertyIsGreaterThan></fes:And></fes:Filter>'
            },
            {
                name: 'two fields OR',
                filters: [obj([g(1, 'OR')], [f('name', '=', 'Roma'), f('name', '=', 'Milano')])],
                ogc: '<ogc:Filter><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Or></ogc:Filter>',
                fes: '<fes:Filter><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:Filter>'
            },
            {
                name: 'single field, root NOR',
                filters: [obj([g(1, 'NOR')], [f('name', '=', 'Roma')])],
                ogc: '<ogc:Filter><ogc:Not><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Not></ogc:Filter>',
                fes: '<fes:Filter><fes:Not><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo></fes:Not></fes:Filter>'
            },
            {
                name: 'two fields NOR',
                filters: [obj([g(1, 'NOR')], [f('name', '=', 'Roma'), f('name', '=', 'Milano')])],
                ogc: '<ogc:Filter><ogc:Not><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Or></ogc:Not></ogc:Filter>',
                fes: '<fes:Filter><fes:Not><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:Not></fes:Filter>'
            },
            {
                name: 'root AND field + subgroup OR single',
                filters: [obj([g(1, 'AND'), g(2, 'OR', 1)], [f('category', '=', 'city'), f('name', '=', 'Milano', 2)])],
                ogc: '<ogc:Filter><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:And></ogc:Filter>',
                fes: '<fes:Filter><fes:And><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:And></fes:Filter>'
            },
            {
                name: 'root AND, only subgroup OR with two',
                filters: [obj([g(1, 'AND'), g(2, 'OR', 1)], [f('name', '=', 'Roma', 2), f('name', '=', 'Milano', 2)])],
                ogc: '<ogc:Filter><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Or></ogc:Filter>',
                fes: '<fes:Filter><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:Filter>'
            },
            {
                name: 'root OR field + subgroup AND two',
                filters: [obj([g(1, 'OR'), g(2, 'AND', 1)], [f('name', '=', 'Roma'), f('category', '=', 'city', 2), f('population', '>', 1000000, 2, 'number')])],
                ogc: '<ogc:Filter><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsGreaterThan><ogc:PropertyName>population</ogc:PropertyName><ogc:Literal>1000000</ogc:Literal></ogc:PropertyIsGreaterThan></ogc:And></ogc:Or></ogc:Filter>',
                fes: '<fes:Filter><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo><fes:And><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsGreaterThan><fes:ValueReference>population</fes:ValueReference><fes:Literal>1000000</fes:Literal></fes:PropertyIsGreaterThan></fes:And></fes:Or></fes:Filter>'
            },
            {
                name: 'root AND field + subgroup NOR single',
                filters: [obj([g(1, 'AND'), g(2, 'NOR', 1)], [f('category', '=', 'city'), f('name', '=', 'Milano', 2)])],
                ogc: '<ogc:Filter><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo><ogc:Not><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Not></ogc:And></ogc:Filter>',
                fes: '<fes:Filter><fes:And><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo><fes:Not><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Not></fes:And></fes:Filter>'
            },
            {
                name: 'root NOR with subgroup OR two',
                filters: [obj([g(1, 'NOR'), g(2, 'OR', 1)], [f('name', '=', 'Roma', 2), f('name', '=', 'Milano', 2)])],
                ogc: '<ogc:Filter><ogc:Not><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Or></ogc:Not></ogc:Filter>',
                fes: '<fes:Filter><fes:Not><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:Not></fes:Filter>'
            },
            {
                name: 'root NOR field + subgroup AND single',
                filters: [obj([g(1, 'NOR'), g(2, 'AND', 1)], [f('name', '=', 'Roma'), f('name', '=', 'Milano', 2)])],
                ogc: '<ogc:Filter><ogc:Not><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Or></ogc:Not></ogc:Filter>',
                fes: '<fes:Filter><fes:Not><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:Not></fes:Filter>'
            },
            {
                name: 'three levels, single field at bottom',
                filters: [obj([g(1, 'AND'), g(2, 'OR', 1), g(3, 'AND', 2)], [f('name', '=', 'Napoli', 3)])],
                ogc: '<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Napoli</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Napoli</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>'
            },
            {
                name: 'two sibling subgroups under OR',
                filters: [obj([g(1, 'OR'), g(2, 'AND', 1), g(3, 'AND', 1, 1)], [f('name', '=', 'Napoli', 2), f('name', '=', 'Genova', 3)])],
                ogc: '<ogc:Filter><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Napoli</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Genova</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Or></ogc:Filter>',
                fes: '<fes:Filter><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Napoli</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Genova</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:Filter>'
            },
            {
                name: 'ilike',
                filters: [obj([g(1, 'AND')], [f('name', 'ilike', 'rom')])],
                ogc: '<ogc:Filter><ogc:PropertyIsLike matchCase="false" wildCard="*" singleChar="." escapeChar="!"><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>*rom*</ogc:Literal></ogc:PropertyIsLike></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsLike matchCase="false" wildCard="*" singleChar="." escapeChar="!"><fes:ValueReference>name</fes:ValueReference><fes:Literal>*rom*</fes:Literal></fes:PropertyIsLike></fes:Filter>'
            },
            {
                name: 'isNull single',
                filters: [obj([g(1, 'AND')], [f('name', 'isNull', undefined)])],
                ogc: '<ogc:Filter><ogc:PropertyIsNull><ogc:PropertyName>name</ogc:PropertyName></ogc:PropertyIsNull></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsNull><fes:ValueReference>name</fes:ValueReference></fes:PropertyIsNull></fes:Filter>'
            },
            {
                name: 'NOR isNull',
                filters: [obj([g(1, 'NOR')], [f('name', 'isNull', undefined)])],
                ogc: '<ogc:Filter><ogc:Not><ogc:PropertyIsNull><ogc:PropertyName>name</ogc:PropertyName></ogc:PropertyIsNull></ogc:Not></ogc:Filter>',
                fes: '<fes:Filter><fes:Not><fes:PropertyIsNull><fes:ValueReference>name</fes:ValueReference></fes:PropertyIsNull></fes:Not></fes:Filter>'
            },
            {
                name: 'range',
                filters: [obj([g(1, 'AND')], [f('population', '><', { lowBound: 500000, upBound: 1000000 }, 1, 'number')])],
                ogc: '<ogc:Filter><ogc:PropertyIsBetween><ogc:PropertyName>population</ogc:PropertyName><ogc:LowerBoundary><ogc:Literal>500000</ogc:Literal></ogc:LowerBoundary><ogc:UpperBoundary><ogc:Literal>1000000</ogc:Literal></ogc:UpperBoundary></ogc:PropertyIsBetween></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsBetween><fes:ValueReference>population</fes:ValueReference><fes:LowerBoundary><fes:Literal>500000</fes:Literal></fes:LowerBoundary><fes:UpperBoundary><fes:Literal>1000000</fes:Literal></fes:UpperBoundary></fes:PropertyIsBetween></fes:Filter>'
            },
            {
                name: 'field without value + field with value',
                filters: [obj([g(1, 'AND')], [f('name', '=', undefined), f('category', '=', 'capital')])],
                ogc: '<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>capital</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>capital</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>'
            },
            {
                name: 'empty subgroup + field',
                filters: [obj([g(1, 'AND'), g(2, 'OR', 1)], [f('category', '=', 'capital')])],
                ogc: '<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>capital</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>capital</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>'
            },
            {
                name: 'filters logic AND empty',
                filters: [{ filters: [{ format: 'logic', logic: 'AND', filters: [] }] }],
                ogc: '',
                fes: ''
            },
            {
                name: 'filters logic OR single cql',
                filters: [{ filters: [{ format: 'logic', logic: 'OR', filters: [{ format: 'cql', body: "name = 'Roma'" }] }] }],
                ogc: '<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>'
            },
            {
                name: 'filters logic NOT single cql',
                filters: [{ filters: [{ format: 'logic', logic: 'NOT', filters: [{ format: 'cql', body: "name = 'Roma'" }] }] }],
                ogc: '<ogc:Filter><ogc:Not><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Not></ogc:Filter>',
                fes: '<fes:Filter><fes:Not><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo></fes:Not></fes:Filter>'
            },
            {
                name: 'filters logic AND nested OR single',
                filters: [{ filters: [{ format: 'logic', logic: 'AND', filters: [{ format: 'cql', body: "category = 'city'" }, { format: 'logic', logic: 'OR', filters: [{ format: 'cql', body: "name = 'Milano'" }] }] }] }],
                ogc: '<ogc:Filter><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:And></ogc:Filter>',
                fes: '<fes:Filter><fes:And><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:And></fes:Filter>'
            },
            {
                name: 'filters logic AND with empty nested',
                filters: [{ filters: [{ format: 'logic', logic: 'AND', filters: [{ format: 'cql', body: "category = 'city'" }, { format: 'logic', logic: 'OR', filters: [] }] }] }],
                ogc: '<ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter>',
                fes: '<fes:Filter><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo></fes:Filter>'
            },
            {
                name: 'cql string + single field',
                filters: ["category = 'city'", obj([g(1, 'OR')], [f('name', '=', 'Milano')])],
                ogc: '<ogc:Filter><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:And></ogc:Filter>',
                fes: '<fes:Filter><fes:And><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:And></fes:Filter>'
            },
            {
                name: 'cql string alone',
                filters: ["name = 'Roma' OR name = 'Milano'"],
                ogc: '<ogc:Filter><ogc:Or><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Roma</ogc:Literal></ogc:PropertyIsEqualTo><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Or></ogc:Filter>',
                fes: '<fes:Filter><fes:Or><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Roma</fes:Literal></fes:PropertyIsEqualTo><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Or></fes:Filter>'
            },
            {
                name: 'three filters, one empty',
                filters: [obj([g(1, 'AND')], [f('name', '=', undefined)]), "category = 'city'", obj([g(1, 'NOR')], [f('name', '=', 'Milano')])],
                ogc: '<ogc:Filter><ogc:And><ogc:PropertyIsEqualTo><ogc:PropertyName>category</ogc:PropertyName><ogc:Literal>city</ogc:Literal></ogc:PropertyIsEqualTo><ogc:Not><ogc:PropertyIsEqualTo><ogc:PropertyName>name</ogc:PropertyName><ogc:Literal>Milano</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Not></ogc:And></ogc:Filter>',
                fes: '<fes:Filter><fes:And><fes:PropertyIsEqualTo><fes:ValueReference>category</fes:ValueReference><fes:Literal>city</fes:Literal></fes:PropertyIsEqualTo><fes:Not><fes:PropertyIsEqualTo><fes:ValueReference>name</fes:ValueReference><fes:Literal>Milano</fes:Literal></fes:PropertyIsEqualTo></fes:Not></fes:And></fes:Filter>'
            }
        ];
        cases.forEach(({ name, filters, ogc, fes }) => {
            it(name, () => {
                expect(mergeFiltersToOGC({ ogcVersion: '1.1.0' }, ...filters)).toBe(ogc);
                expect(mergeFiltersToOGC({ ogcVersion: '2.0.0' }, ...filters)).toBe(fes);
            });
        });
        it('a BBOX filter has an Or only with two or more extents', () => {
            const bbox = (extent) => obj([g(1, 'AND')], [], { spatialField: { attribute: 'geom', operation: 'BBOX', geometry: { projection: 'EPSG:4326', extent } } });
            const tags = (filter) => (filter.match(/<fes:(Or|And|BBOX)[ >]/g) || []).map(tag => tag.slice(5, -1));
            expect(tags(mergeFiltersToOGC({ ogcVersion: '2.0.0' }, bbox([[12, 41, 13, 43]])))).toEqual(['BBOX']);
            expect(tags(mergeFiltersToOGC({ ogcVersion: '2.0.0' }, bbox([[12, 41, 13, 43], [9, 45, 10, 46]])))).toEqual(['Or', 'BBOX', 'BBOX']);
        });
        it('a spatial filter and a single condition are joined by one And', () => {
            const spatialField = { attribute: 'geom', operation: 'INTERSECTS', geometry: { type: 'Point', projection: 'EPSG:4326', coordinates: [1, 2] } };
            const tags = (filter) => (filter.match(/<fes:(Or|And|Intersects|PropertyIsEqualTo)[ >]/g) || []).map(tag => tag.slice(5, -1));
            expect(tags(mergeFiltersToOGC({ ogcVersion: '2.0.0' }, obj([g(1, 'OR')], [f('category', '=', 'capital')], { spatialField })))).toEqual(['And', 'PropertyIsEqualTo', 'Intersects']);
            expect(tags(mergeFiltersToOGC({ ogcVersion: '2.0.0' }, obj([g(1, 'AND')], [], { spatialField })))).toEqual(['Intersects']);
        });
    });
    describe('viewport entry of the attribute table', () => {
        const polygon = (x) => ({
            type: 'Polygon',
            projection: 'EPSG:3857',
            coordinates: [[[x, 0], [x, 1], [x + 1, 1], [x + 1, 0], [x, 0]]]
        });
        const selection = (x) => ({ attribute: 'the_geom', method: 'Polygon', operation: 'INTERSECTS', geometry: polygon(x) });
        const filterObj = {
            spatialFieldOperator: 'OR',
            spatialField: [selection(0), selection(10)],
            filters: [{
                id: 'featuregrid-viewport',
                format: 'mapstore-query-panel',
                version: '1.0.0',
                spatialField: { attribute: 'the_geom', method: 'Rectangle', operation: 'INTERSECTS', geometry: polygon(100) }
            }]
        };
        it('restricts the OR of the selected geometries in cql', () => {
            const parts = toCQLFilter(filterObj).split(') AND (');
            expect(parts.length).toBe(2);
            expect(parts[0].indexOf(' OR ')).toNotBe(-1);
            expect(parts[1].indexOf('100 0')).toNotBe(-1);
        });
        it('restricts the OR of the selected geometries in ogc', () => {
            const ogc = toOGCFilter('layer', filterObj, '1.1.0');
            const filter = ogc.substring(ogc.indexOf('<ogc:Filter>'), ogc.indexOf('</ogc:Filter>'));
            expect(filter.indexOf('<ogc:Filter><ogc:And><ogc:Or>')).toBe(0);
            expect(filter.indexOf('</ogc:Or><ogc:Intersects>')).toNotBe(-1);
        });
    });
});
