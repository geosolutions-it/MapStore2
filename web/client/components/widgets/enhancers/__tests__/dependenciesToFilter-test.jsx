/*
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import {createSink} from 'recompose';
import expect from 'expect';

import dependenciesToFilter from '../dependenciesToFilter';
import {
    inputFilterObjSpatial,
    inputQuickFiltersStateAbbr,
    spatialFilterMultiple,
    resultSpatialFilterMultiple,
    inputLayerFilterSTATENAME,
    layerFilter,
    emptyLayerFilter,
    resultFilterOnly,
    resultFilterObjRes1,
    resultMergeFilterRes,
    resultMergeFilterCQLRes,
    resultQuickFilters,
    resultQuickFiltersAndDependenciesQF,
    resultQuickFiltersAndDependenciesFilter,
    resultSpatialAndQuickFilters,
    resultLayerFilter,
    resultFilterForEmptyGeom,
    resultInteractionFiltersOnly
} from '../../../../test-resources/widgets/dependenciesToFiltersData';

describe('widgets dependenciesToFilter enhancer', () => {

    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('dependenciesToFilter default', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(undefined);
            done();
        }));
        ReactDOM.render(<Sink />, document.getElementById("container"));
    });
    it('dependenciesToFilter with quickFilters only', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultQuickFilters);
            done();
        }));
        ReactDOM.render(<Sink quickFilters={inputQuickFiltersStateAbbr}
            options={{
                propertyName: ["state_abbr"]
            }}/>, document.getElementById("container"));
    });
    it('dependenciesToFilter with interactionFilters only', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultInteractionFiltersOnly);
            done();
        }));
        ReactDOM.render(<Sink
            interactionFilters={[{ format: 'cql', body: 'prop = 1' }]}
        />, document.getElementById("container"));
    });
    it('dependenciesToFilter with quickFilters and dependencies.quickFilters', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultQuickFiltersAndDependenciesQF);
            done();
        }));
        ReactDOM.render(<Sink
            quickFilters={inputQuickFiltersStateAbbr}
            mapSync
            dependencies = {{
                quickFilters: inputQuickFiltersStateAbbr
            }}
            options={{
                propertyName: ["state_abbr"]
            }}/>, document.getElementById("container"));
    });
    it('dependenciesToFilter with filter and quickFilter', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultFilterOnly);
            done();
        }));
        ReactDOM.render(<Sink
            quickFilters={inputQuickFiltersStateAbbr}
            filter={inputLayerFilterSTATENAME}
            options={{
                propertyName: ["state_abbr"]
            }}/>, document.getElementById("container"));
    });
    it('dependenciesToFilter with dependencies.filter and quickFilters', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultQuickFiltersAndDependenciesFilter);
            done();
        }));
        ReactDOM.render(<Sink
            quickFilters={inputQuickFiltersStateAbbr}
            mapSync
            dependencies={{
                filter: inputLayerFilterSTATENAME
            }}
            options={{
                propertyName: ["state_abbr"]
            }}/>, document.getElementById("container"));
    });
    it('dependenciesToFilter with quickFilter only and spatial filter', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultSpatialAndQuickFilters);
            done();
        }));
        ReactDOM.render(<Sink
            filter={inputFilterObjSpatial}
            quickFilters={inputQuickFiltersStateAbbr}
            options={{
                propertyName: ["state_abbr"]
            }}
        />, document.getElementById("container"));
    });
    it('dependenciesToFilter spatial filter', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultFilterObjRes1);
            done();
        }));
        ReactDOM.render(<Sink filter={inputFilterObjSpatial}/>, document.getElementById("container"));
    });
    it('dependenciesToFilter with custom spatialFieldOpeartor filter', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultSpatialFilterMultiple);
            done();
        }));
        ReactDOM.render(<Sink filter={spatialFilterMultiple} />, document.getElementById("container"));
    });
    it('dependenciesToFilter with mapsync and spatial filter', (done) => {
        const Sink = dependenciesToFilter(createSink( props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultMergeFilterRes);
            done();
        }));
        ReactDOM.render(<Sink
            mapSync
            geomProp={"geometry"}
            dependencies={ {
                viewport: {"bounds": {"minx": "-1", "miny": "-1", "maxx": "1", "maxy": "1"}, "crs": "EPSG:4326", "rotation": 0}
            } } filter={inputFilterObjSpatial}/>, document.getElementById("container"));
    });
    it('dependenciesToFilter with mapsync, spatial filter and cql_filter', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultMergeFilterCQLRes);
            done();
        }));
        ReactDOM.render(<Sink
            mapSync
            geomProp={"geometry"}
            layer={{
                name: "test",
                id: "test"
            }}
            dependencies={{
                layers: [{id: "test", params: {
                    cql_filter: "prop = 'value'"
                }}],
                viewport: { "bounds": { "minx": "-1", "miny": "-1", "maxx": "1", "maxy": "1" }, "crs": "EPSG:4326", "rotation": 0 }
            }} filter={inputFilterObjSpatial} />, document.getElementById("container"));

    });

    it('dependenciesToFilter with layerFilter', (done) => {

        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultLayerFilter);
            expect(props.layer.layerFilter.disabled).toBe(false);
            done();
        }));
        ReactDOM.render(<Sink
            mapSync
            layer={layerFilter}
        />, document.getElementById("container"));

    });

    it('dependenciesToFilter with empty layerFilter', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(undefined);
            done();
        }));
        const layer = { ...layerFilter, layerFilter: { } };
        ReactDOM.render(<Sink
            mapSync
            layer={layer}
        />, document.getElementById("container"));
    });

    it('dependenciesToFilter with layerFilter and no mapSync', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(undefined);
            done();
        }));
        ReactDOM.render(<Sink
            layer={layerFilter}
        />, document.getElementById("container"));
    });

    it('dependenciesToFilter with empty filter parts', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(undefined);
            done();
        }));
        const layer = { ...layerFilter, layerFilter: { } };
        ReactDOM.render(<Sink
            mapSync
            layer={layer}
            options={{aggregateFunction: "Count",
                aggregationAttribute: "SUB_REGION",
                groupByAttributes: undefined
            }}
        />, document.getElementById("container"));
    });

    it('dependenciesToFilter with empty layerFilter', (done) => {

        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.layer.layerFilter).toBe(undefined);
            done();
        }));
        ReactDOM.render(<Sink
            mapSync
            layer={emptyLayerFilter}
        />, document.getElementById("container"));

    });
    it('dependenciesToFilter for charts', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toBeTruthy();
            expect(props.filter).toBeTruthy();
            expect(props.filter).toBe(resultMergeFilterCQLRes);
            done();
        }));
        const charts = [{chartId: "1", layer: { name: "test", id: "test"}},
            {chartId: "2", layer: { name: "test2", id: "test2"}}];
        ReactDOM.render(<Sink
            mapSync
            geomProp={"geometry"}
            selectedChartId={"1"}
            filter={inputFilterObjSpatial}
            dependenciesMap={{layer: 'widgets[2].layer'}}
            layer={{name: "test", id: "test"}}
            widgets={[{id: "1", widgetType: "chart", charts},
                {id: "2", widgetType: 'table'}]}
            charts={charts}
            dependencies={{
                layers: [{id: "test", params: {
                    cql_filter: "prop = 'value'"
                }}],
                viewport: { "bounds": { "minx": "-1", "miny": "-1", "maxx": "1", "maxy": "1" }, "crs": "EPSG:4326", "rotation": 0 }
            }}  />, document.getElementById("container"));

    });

    it('dependenciesToFilter with empty geomProp', (done) => {
        const Sink = dependenciesToFilter(createSink(props => {
            expect(props).toExist();
            expect(props.filter).toBe(resultFilterForEmptyGeom);
            done();
        }));
        ReactDOM.render(<Sink
            mapSync
            layer={{
                name: "test",
                id: "test"
            }}
            dependencies={{
                layers: [{id: "test", params: {
                    cql_filter: "prop = 'value'"
                }}],
                viewport: { "bounds": { "minx": "-1", "miny": "-1", "maxx": "1", "maxy": "1" }, "crs": "EPSG:4326", "rotation": 0 }
            }} filter={inputFilterObjSpatial} />, document.getElementById("container"));

    });
    describe('filterObj, the whole filter in MapStore format', () => {
        const viewport = { "bounds": { "minx": "-1", "miny": "-1", "maxx": "1", "maxy": "1" }, "crs": "EPSG:4326", "rotation": 0 };
        const viewportField = {
            attribute: "geometry",
            method: 'Rectangle',
            operation: 'INTERSECTS',
            geometry: {
                type: 'Polygon',
                radius: 0,
                projection: 'EPSG:4326',
                coordinates: [[[-1, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]]],
                extent: [-1, -1, 1, 1],
                center: [0, 0]
            }
        };
        const interactionFilter = { format: 'logic', logic: 'OR', filters: [{ format: 'cql', body: 'prop = 1' }] };
        it('holds the filter, the viewport, the cql_filter of the dependency and the interaction filters', (done) => {
            const Sink = dependenciesToFilter(createSink(props => {
                expect(props.filterObj.spatialField).toEqual([inputFilterObjSpatial.spatialField, viewportField]);
                expect(props.filterObj.filters).toEqual([
                    { format: 'cql', version: '1.0.0', body: "prop = 'value'" },
                    interactionFilter
                ]);
                done();
            }));
            ReactDOM.render(<Sink
                mapSync
                geomProp="geometry"
                layer={{ name: "test", id: "test" }}
                interactionFilters={[interactionFilter]}
                dependencies={{
                    layers: [{ id: "test", params: { cql_filter: "prop = 'value'" } }],
                    viewport
                }}
                filter={inputFilterObjSpatial} />, document.getElementById("container"));
        });
        it('has no viewport when the widget is not synchronized with the map', (done) => {
            const Sink = dependenciesToFilter(createSink(props => {
                expect(props.filterObj.spatialField).toEqual(inputFilterObjSpatial.spatialField);
                expect(props.filterObj.filters).toEqual([interactionFilter]);
                done();
            }));
            ReactDOM.render(<Sink
                geomProp="geometry"
                interactionFilters={[interactionFilter]}
                dependencies={{ viewport }}
                filter={inputFilterObjSpatial} />, document.getElementById("container"));
        });
        it('has no viewport when the widget has no geometry attribute, as the OGC filter', (done) => {
            const Sink = dependenciesToFilter(createSink(props => {
                expect(props.filter).toBe(undefined);
                expect(props.filterObj).toEqual({});
                done();
            }));
            ReactDOM.render(<Sink mapSync dependencies={{ viewport }} />, document.getElementById("container"));
        });
        it('holds the quick filters of the table', (done) => {
            const Sink = dependenciesToFilter(createSink(props => {
                expect(props.filterObj.filterFields.length).toBe(1);
                expect(props.filterObj.filterFields[0].attribute).toBe("state_abbr");
                expect(props.filterObj.filterFields[0].value).toBe("I");
                expect(props.filterObj.filterFields[0].operator).toBe("ilike");
                done();
            }));
            ReactDOM.render(<Sink
                quickFilters={inputQuickFiltersStateAbbr}
                options={{ propertyName: ["state_abbr"] }} />, document.getElementById("container"));
        });
        it('does not add the viewport to spatial fields joined with OR', (done) => {
            const Sink = dependenciesToFilter(createSink(props => {
                expect(props.filterObj.spatialField).toEqual(spatialFilterMultiple.spatialField);
                expect(props.filterObj.spatialFieldOperator).toBe("OR");
                done();
            }));
            ReactDOM.render(<Sink
                mapSync
                geomProp="geometry"
                dependencies={{ viewport }}
                filter={spatialFilterMultiple} />, document.getElementById("container"));
        });
        it('adds the viewport with AND to a single spatial field, whatever its operator', (done) => {
            const Sink = dependenciesToFilter(createSink(props => {
                expect(props.filterObj.spatialField).toEqual([inputFilterObjSpatial.spatialField, viewportField]);
                expect(props.filterObj.spatialFieldOperator).toBe("AND");
                done();
            }));
            ReactDOM.render(<Sink
                mapSync
                geomProp="geometry"
                dependencies={{ viewport }}
                filter={{ ...inputFilterObjSpatial, spatialFieldOperator: "OR" }} />, document.getElementById("container"));
        });
        it('does not add the viewport next to a BBOX spatial field', (done) => {
            const bboxField = { operation: "BBOX", attribute: "geometry", geometry: { extent: [[1, 1, 2, 2]], projection: "EPSG:4326" } };
            const Sink = dependenciesToFilter(createSink(props => {
                expect(props.filterObj.spatialField).toEqual(bboxField);
                done();
            }));
            ReactDOM.render(<Sink
                mapSync
                geomProp="geometry"
                dependencies={{ viewport }}
                filter={{ spatialField: bboxField }} />, document.getElementById("container"));
        });
    });
});
