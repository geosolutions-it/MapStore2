/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';

import { testEpic, addTimeoutEpic, TEST_TIMEOUT } from './epicTestUtils';
import { applyFilterWidgetInteractionsEpic, cleanupAndReapplyFilterWidgetInteractionsEpic } from '../interactions';
import { applyFilterWidgetInteractions, zoomToFilterExtent } from '../../actions/interactions';
import { UPDATE_PROPERTY, DELETE, insertWidget } from '../../actions/widgets';
import { CHANGE_LAYER_PARAMS, CHANGE_LAYER_PROPERTIES, removeNode } from '../../actions/layers';
import { TARGET_TYPES } from '../../utils/InteractionUtils';

const FILTER_ID = 'filter-1';
const FILTER_WIDGET_ID = 'filter-widget-1';
const CHART_WIDGET_ID = 'chart-widget-1';
const TABLE_WIDGET_ID = 'table-widget-1';
const MAP_WIDGET_ID = 'map-widget-1';
const MAP_ID = 'map-1';
const MAP_LAYER_ID = 'layer-1';
const TRACE_ID = 'trace-1';
const CHART_ID = 'chart-1';

const makeFilterWidget = (overrides = {}) => ({
    id: FILTER_WIDGET_ID,
    widgetType: 'filter',
    title: 'Filter Widget',
    filters: [{
        id: FILTER_ID,
        data: {
            dataSource: 'features',
            valuesFrom: 'grouped',
            valueAttribute: 'STATE_NAME'
        }
    }],
    selections: { [FILTER_ID]: ['Arizona'] },
    interactions: [
        {
            id: 'int-1',
            plugged: true,
            targetType: 'applyFilter',
            source: { nodePath: `root.widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
            target: { nodePath: `root.widgets[${CHART_WIDGET_ID}].charts[${CHART_ID}].traces[${TRACE_ID}]` }
        }
    ],
    ...overrides
});

const makeChartWidget = (overrides = {}) => ({
    id: CHART_WIDGET_ID,
    widgetType: 'chart',
    title: 'Chart Widget',
    charts: [{
        chartId: CHART_ID,
        traces: [{
            id: TRACE_ID,
            type: 'pie',
            layer: { name: 'test:layer', id: 'layer-1' }
        }]
    }],
    ...overrides
});

const makeTableWidget = (overrides = {}) => ({
    id: TABLE_WIDGET_ID,
    widgetType: 'table',
    title: 'Table Widget',
    layer: { name: 'test:layer', id: 'layer-1' },
    ...overrides
});

const makeMapWidget = (overrides = {}) => ({
    id: MAP_WIDGET_ID,
    widgetType: 'map',
    title: 'Map Widget',
    maps: [{
        mapId: MAP_ID,
        name: 'Map 1',
        layers: [{
            id: MAP_LAYER_ID,
            name: 'test:layer',
            type: 'wms',
            group: 'overlay'
        }]
    }],
    ...overrides
});

const makeState = (widgets, layersState = null) => {
    const state = {
        widgets: {
            containers: {
                floating: {
                    widgets
                }
            }
        }
    };
    if (layersState) {
        state.layers = layersState;
    }
    return state;
};

describe('interactions epics', () => {
    describe('applyFilterWidgetInteractionsEpic', () => {
        it('dispatches updateWidgetProperty with charts and trace.interactionFilters for chart target', (done) => {
            const filterWidget = makeFilterWidget();
            const chartWidget = makeChartWidget();
            const state = makeState([filterWidget, chartWidget]);

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].id).toBe(CHART_WIDGET_ID);
                    expect(actions[0].key).toBe('charts');
                    expect(Array.isArray(actions[0].value)).toBe(true);
                    const charts = actions[0].value;
                    expect(charts.length).toBe(1);
                    const traces = charts[0].traces || [];
                    expect(traces.length).toBe(1);
                    expect(Array.isArray(traces[0].interactionFilters)).toBe(true);
                    expect(traces[0].interactionFilters.length).toBeGreaterThan(0);
                    expect(traces[0].interactionFilters[0].appliedFromWidget).toBe(FILTER_WIDGET_ID);
                    expect(traces[0].layer).toBeTruthy();
                    expect(traces[0].layer.layerFilter).toBeFalsy();
                },
                state,
                done
            );
        });

        it('dispatches changeLayerProperties with full default layerFilter when layer has null layerFilter (map layer target)', (done) => {
            const LAYER_ID = 'layer-1';
            const filterWidget = makeFilterWidget({
                interactions: [{
                    id: 'int-map-layer',
                    plugged: true,
                    targetType: 'applyFilter',
                    source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: { nodePath: `map.layers[${LAYER_ID}]` }
                }]
            });
            const layersState = { flat: [{ id: LAYER_ID, name: 'test:layer' }] };
            const state = makeState([filterWidget], layersState);

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(CHANGE_LAYER_PROPERTIES);
                    expect(actions[0].layer).toBe(LAYER_ID);
                    const layerFilter = actions[0].newProperties?.layerFilter;
                    expect(layerFilter).toBeTruthy();
                    expect(Array.isArray(layerFilter.groupFields)).toBe(true);
                    expect(layerFilter.groupFields.length).toBeGreaterThan(0);
                    expect(Array.isArray(layerFilter.filterFields)).toBe(true);
                    expect(layerFilter.attributePanelExpanded).toBe(true);
                    expect(layerFilter.spatialField).toBeTruthy();
                    expect(Array.isArray(layerFilter.filters)).toBe(true);
                    expect(layerFilter.filters.length).toBeGreaterThan(0);
                },
                state,
                done
            );
        });

        it('disabled filter behaves like a cleared filter: emits update with empty interactionFilters', (done) => {
            const filterWidget = makeFilterWidget({
                filters: [{
                    id: FILTER_ID,
                    disabled: true,
                    data: {
                        dataSource: 'features',
                        valuesFrom: 'grouped',
                        valueAttribute: 'STATE_NAME',
                        noSelectionMode: 'exclude'
                    }
                }],
                selections: { [FILTER_ID]: [] },
                interactions: [{
                    id: 'int-2',
                    plugged: true,
                    targetType: 'applyFilter',
                    source: { nodePath: `root.widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: { nodePath: `root.widgets[${TABLE_WIDGET_ID}]` }
                }]
            });
            const tableWidget = makeTableWidget();
            const state = makeState([filterWidget, tableWidget]);

            testEpic(
                addTimeoutEpic(applyFilterWidgetInteractionsEpic, 100),
                2,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    const update = actions.find(a => a.type === UPDATE_PROPERTY);
                    expect(update).toBeTruthy();
                    expect(update.id).toBe(TABLE_WIDGET_ID);
                    expect(update.key).toBe('interactionFilters');
                    expect(Array.isArray(update.value)).toBe(true);
                    expect(update.value.length).toBe(0);
                },
                state,
                done
            );
        });

        it('dispatches updateWidgetProperty with interactionFilters for table target', (done) => {
            const filterWidget = makeFilterWidget({
                interactions: [{
                    id: 'int-2',
                    plugged: true,
                    targetType: 'applyFilter',
                    source: { nodePath: `root.widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: { nodePath: `root.widgets[${TABLE_WIDGET_ID}]` }
                }]
            });
            const tableWidget = makeTableWidget();
            const state = makeState([filterWidget, tableWidget]);

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].id).toBe(TABLE_WIDGET_ID);
                    expect(actions[0].key).toBe('interactionFilters');
                    expect(Array.isArray(actions[0].value)).toBe(true);
                    expect(actions[0].value.length).toBeGreaterThan(0);
                    expect(actions[0].value[0].appliedFromWidget).toBe(FILTER_WIDGET_ID);
                },
                state,
                done
            );
        });

        it('dispatches updateWidgetProperty with maps for layer time dimension target when timeline is unavailable', (done) => {
            const filterWidget = makeFilterWidget({
                selections: { [FILTER_ID]: ['2020-01-01T00:00:00Z'] },
                interactions: [{
                    id: 'int-dim',
                    plugged: true,
                    targetType: 'applyDimension',
                    source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: {
                        nodePath: `widgets[${MAP_WIDGET_ID}].maps[${MAP_ID}].layers[${MAP_LAYER_ID}].params.time`,
                        metaData: {
                            dimension: 'time'
                        }
                    }
                }]
            });
            const mapWidget = makeMapWidget();
            const state = {
                ...makeState([filterWidget, mapWidget]),
                context: {
                    currentContext: {
                        plugins: {
                            desktop: []
                        }
                    }
                }
            };

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].id).toBe(MAP_WIDGET_ID);
                    expect(actions[0].key).toBe('maps[0].layers[0].params.time');
                    expect(actions[0].value).toBe('2020-01-01T00:00:00Z');
                },
                state,
                done
            );
        });

        it('applies the interval of a range filter to the time dimension of a map layer', (done) => {
            const filterWidget = makeFilterWidget({
                filters: [{
                    id: FILTER_ID,
                    data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'year', valueAttributeType: 'date-time' },
                    layout: { variant: 'slider', stepUnit: 'year', rangeEnds: 'both', forceSelection: true }
                }],
                selections: { [FILTER_ID]: [{ start: '1940-01-01T00:00:00.000Z', end: '1990-01-01T00:00:00.000Z' }] },
                interactions: [{
                    id: 'int-dim',
                    plugged: true,
                    targetType: 'applyDimension',
                    source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: {
                        nodePath: `widgets[${MAP_WIDGET_ID}].maps[${MAP_ID}].layers[${MAP_LAYER_ID}].params.time`,
                        metaData: { dimension: 'time' }
                    }
                }]
            });
            const state = {
                ...makeState([filterWidget, makeMapWidget()]),
                context: { currentContext: { plugins: { desktop: [] } } }
            };
            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].key).toBe('maps[0].layers[0].params.time');
                    expect(actions[0].value).toBe('1940-01-01T00:00:00.000Z/1990-12-31T23:59:59.999Z');
                },
                state,
                done
            );
        });

        it('dispatches updateWidgetProperty with maps for elevation dimension target on map layer', (done) => {
            const filterWidget = makeFilterWidget({
                selections: { [FILTER_ID]: [200] },
                interactions: [{
                    id: 'int-elev',
                    plugged: true,
                    targetType: 'applyDimension',
                    source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: {
                        nodePath: `widgets[${MAP_WIDGET_ID}].maps[${MAP_ID}].layers[${MAP_LAYER_ID}].params.elevation`,
                        metaData: {
                            dimension: 'elevation'
                        }
                    }
                }]
            });
            const mapWidget = makeMapWidget();
            const state = makeState([filterWidget, mapWidget]);

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].id).toBe(MAP_WIDGET_ID);
                    expect(actions[0].key).toBe('maps[0].layers[0].params.elevation');
                    expect(actions[0].value).toBe(200);
                },
                state,
                done
            );
        });

        it('dispatches changeLayerParams for elevation dimension target on main map layer', (done) => {
            const LAYER_ID = 'mapstore:elevation_test__094852c0-0585-11f1-bc35-ed1a4c87fb4e';
            const filterWidget = makeFilterWidget({
                selections: { [FILTER_ID]: [200] },
                interactions: [{
                    id: 'int-main-map-elev',
                    plugged: true,
                    targetType: 'applyDimension',
                    source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: {
                        nodePath: `map.layers[${LAYER_ID}].params.elevation`,
                        metaData: {
                            dimension: 'elevation'
                        }
                    }
                }]
            });
            const state = makeState([filterWidget]);

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(CHANGE_LAYER_PARAMS);
                    expect(actions[0].layer).toBe(LAYER_ID);
                    expect(actions[0].params).toEqual({ elevation: 200 });
                },
                state,
                done
            );
        });

        it('dispatches updateWidgetProperty for chart axis applied current time dimension target', (done) => {
            const filterWidget = makeFilterWidget({
                selections: { [FILTER_ID]: ['2020-01-01T00:00:00Z'] },
                interactions: [{
                    id: 'int-chart-axis-time',
                    plugged: true,
                    targetType: 'applyDimension',
                    source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: {
                        nodePath: `widgets[${CHART_WIDGET_ID}].charts[${CHART_ID}].traces[${TRACE_ID}].xAxisOpts[x-axis-1].appliedCurrentTime`,
                        metaData: {
                            dimension: 'time'
                        }
                    }
                }]
            });
            const chartWidget = makeChartWidget({
                charts: [{
                    chartId: CHART_ID,
                    xAxisOpts: [{ id: 0 }, { id: 'x-axis-1', type: 'date', showCurrentTime: true }],
                    yAxisOpts: [{ id: 0 }],
                    traces: [{
                        id: TRACE_ID,
                        type: 'bar',
                        xaxis: 'x-axis-1',
                        layer: { name: 'test:layer', id: 'layer-1' }
                    }]
                }]
            });
            const state = makeState([filterWidget, chartWidget]);
            state.context = {
                currentContext: {
                    plugins: {
                        desktop: []
                    }
                }
            };

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].id).toBe(CHART_WIDGET_ID);
                    expect(actions[0].key).toBe('charts[0].xAxisOpts[1].appliedCurrentTime');
                    expect(actions[0].value).toBe('2020-01-01T00:00:00Z');
                },
                state,
                done
            );
        });

        it('only processes zoomTo interactions when isManualZoomTrigger is true (ZOOM_TO_FILTER_EXTENT)', (done) => {
            const LAYER_ID = 'layer-1';
            const filterWidget = makeFilterWidget({
                interactions: [
                    {
                        id: 'int-map-layer',
                        plugged: true,
                        targetType: TARGET_TYPES.APPLY_FILTER,
                        source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                        target: { nodePath: `map.layers[${LAYER_ID}]` }
                    },
                    {
                        id: 'int-zoom-to',
                        plugged: true,
                        targetType: TARGET_TYPES.APPLY_ZOOM_TO,
                        source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                        target: { nodePath: 'map.zoomTo' }
                    }
                ]
            });
            const layersState = { flat: [{ id: LAYER_ID, name: 'test:layer' }] };
            const state = makeState([filterWidget], layersState);

            testEpic(
                addTimeoutEpic(applyFilterWidgetInteractionsEpic, 10),
                1,
                [zoomToFilterExtent(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    // It should not dispatch CHANGE_LAYER_PROPERTIES because applyFilter is skipped.
                    // Instead it times out waiting for zoomTo async WFS request (which fails silently).
                    expect(actions[0].type).toBe(TEST_TIMEOUT);
                },
                state,
                done
            );
        });

        it('processes zoomTo interactions after other interactions (using concatMap)', (done) => {
            const LAYER_ID = 'layer-1';
            const filterWidget = makeFilterWidget({
                interactions: [
                    {
                        id: 'int-zoom-to', // Placed first, but sortBy should move it to the end
                        plugged: true,
                        targetType: TARGET_TYPES.APPLY_ZOOM_TO,
                        source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                        target: { nodePath: 'map.zoomTo' }
                    },
                    {
                        id: 'int-map-layer',
                        plugged: true,
                        targetType: TARGET_TYPES.APPLY_FILTER,
                        source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                        target: { nodePath: `map.layers[${LAYER_ID}]` }
                    }
                ]
            });
            const layersState = { flat: [{ id: LAYER_ID, name: 'test:layer' }] };
            const state = makeState([filterWidget], layersState);

            testEpic(
                applyFilterWidgetInteractionsEpic,
                1,
                [applyFilterWidgetInteractions(FILTER_WIDGET_ID, 'floating', FILTER_ID)],
                (actions) => {
                    // Even with zoomTo placed first, applyFilter should still be executed and emit its action.
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(CHANGE_LAYER_PROPERTIES);
                },
                state,
                done
            );
        });
    });

    describe('cleanupAndReapplyFilterWidgetInteractionsEpic', () => {
        it('on remove map layer, removes interactions targeting deleted main map layer', (done) => {
            const deletedLayerId = 'layer-A';
            const remainingLayerId = 'layer-B';
            const filterWidget = makeFilterWidget({
                interactions: [
                    {
                        id: 'int-layer-a',
                        plugged: true,
                        targetType: 'applyStyle',
                        source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                        target: { nodePath: `map.layers[${deletedLayerId}]` }
                    },
                    {
                        id: 'int-layer-b',
                        plugged: true,
                        targetType: 'applyStyle',
                        source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                        target: { nodePath: `map.layers[${remainingLayerId}]` }
                    }
                ]
            });
            const state = makeState([filterWidget]);

            testEpic(
                cleanupAndReapplyFilterWidgetInteractionsEpic,
                1,
                [removeNode(deletedLayerId, 'layers')],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].id).toBe(FILTER_WIDGET_ID);
                    expect(actions[0].key).toBe('interactions');
                    const updatedInteractions = actions[0].value || [];
                    expect(updatedInteractions.length).toBe(1);
                    expect(updatedInteractions[0].id).toBe('int-layer-b');
                    expect(updatedInteractions[0].target.nodePath).toBe(`map.layers[${remainingLayerId}]`);
                },
                state,
                done
            );
        });

        it('on DELETE filter widget, cleans up trace.interactionFilters from chart and dispatches updateWidgetProperty(charts)', (done) => {
            const filterWidget = makeFilterWidget();
            const chartWidget = makeChartWidget({
                charts: [{
                    chartId: CHART_ID,
                    traces: [{
                        id: TRACE_ID,
                        type: 'pie',
                        layer: { name: 'test:layer', id: 'layer-1' },
                        interactionFilters: [{
                            id: 'f1',
                            appliedFromWidget: FILTER_WIDGET_ID,
                            format: 'logic',
                            filters: []
                        }]
                    }]
                }]
            });
            const state = makeState([filterWidget, chartWidget]);

            testEpic(
                cleanupAndReapplyFilterWidgetInteractionsEpic,
                1,
                [{ type: DELETE, widget: filterWidget, target: 'floating' }],
                (actions) => {
                    const updateActions = actions.filter(a => a.type === UPDATE_PROPERTY);
                    expect(updateActions.length >= 1).toBe(true);
                    const chartUpdate = updateActions.find(a => a.key === 'charts' && a.id === CHART_WIDGET_ID);
                    expect(chartUpdate).toBeTruthy();
                    const traces = chartUpdate.value[0].traces || [];
                    expect(traces.length).toBe(1);
                    expect(traces[0].interactionFilters).toEqual([]);
                },
                state,
                done
            );
        });

        it('on DELETE filter widget, cleans up widget.interactionFilters from table and dispatches updateWidgetProperty(interactionFilters)', (done) => {
            const filterWidget = makeFilterWidget();
            const tableWidget = makeTableWidget({
                interactionFilters: [{
                    id: 'f1',
                    appliedFromWidget: FILTER_WIDGET_ID,
                    format: 'logic',
                    filters: []
                }]
            });
            const state = makeState([filterWidget, tableWidget]);

            testEpic(
                cleanupAndReapplyFilterWidgetInteractionsEpic,
                1,
                [{ type: DELETE, widget: filterWidget, target: 'floating' }],
                (actions) => {
                    const updateActions = actions.filter(a => a.type === UPDATE_PROPERTY);
                    expect(updateActions.length >= 1).toBe(true);
                    const tableUpdate = updateActions.find(a => a.key === 'interactionFilters' && a.id === TABLE_WIDGET_ID);
                    expect(tableUpdate).toBeTruthy();
                    expect(tableUpdate.value).toEqual([]);
                },
                state,
                done
            );
        });

        it('on DELETE filter widget, resets connected chart axis applied current time', (done) => {
            const filterWidget = makeFilterWidget({
                interactions: [{
                    id: 'int-chart-axis-time',
                    plugged: true,
                    targetType: 'applyDimension',
                    source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[${FILTER_ID}]` },
                    target: {
                        nodePath: `widgets[${CHART_WIDGET_ID}].charts[${CHART_ID}].traces[${TRACE_ID}].xAxisOpts[x-axis-1].appliedCurrentTime`,
                        metaData: { dimension: 'time' }
                    }
                }]
            });
            const chartWidget = makeChartWidget({
                charts: [{
                    chartId: CHART_ID,
                    xAxisOpts: [{ id: 0 }, { id: 'x-axis-1', type: 'date', showCurrentTime: true, appliedCurrentTime: '2020-01-01T00:00:00Z' }],
                    traces: [{
                        id: TRACE_ID,
                        type: 'bar',
                        xaxis: 'x-axis-1'
                    }]
                }]
            });
            const state = makeState([chartWidget]);

            testEpic(
                cleanupAndReapplyFilterWidgetInteractionsEpic,
                1,
                [{ type: DELETE, widget: filterWidget, target: 'floating' }],
                (actions) => {
                    const axisUpdate = actions.find(a =>
                        a.type === UPDATE_PROPERTY
                        && a.id === CHART_WIDGET_ID
                        && a.key === 'charts[0].xAxisOpts[1].appliedCurrentTime'
                    );
                    expect(axisUpdate).toBeTruthy();
                    expect(axisUpdate.value).toBe(null);
                },
                state,
                done
            );
        });

        it('on INSERT filter widget, resets chart axis effects from deleted interactions', (done) => {
            const deletedInteraction = {
                id: 'deleted-chart-axis-time',
                plugged: true,
                targetType: 'applyDimension',
                source: { nodePath: `widgets[${FILTER_WIDGET_ID}].filters[deleted-filter]` },
                target: {
                    nodePath: `widgets[${CHART_WIDGET_ID}].charts[${CHART_ID}].traces[${TRACE_ID}].xAxisOpts[x-axis-1].appliedCurrentTime`,
                    metaData: { dimension: 'time' }
                }
            };
            const filterWidget = makeFilterWidget({
                filters: [],
                selections: {},
                interactions: [],
                deletedInteractions: [deletedInteraction]
            });
            const chartWidget = makeChartWidget({
                charts: [{
                    chartId: CHART_ID,
                    xAxisOpts: [{ id: 0 }, { id: 'x-axis-1', type: 'date', showCurrentTime: true, appliedCurrentTime: '2020-01-01T00:00:00Z' }],
                    traces: [{
                        id: TRACE_ID,
                        type: 'bar',
                        xaxis: 'x-axis-1'
                    }]
                }]
            });
            const state = makeState([{ ...filterWidget, deletedInteractions: undefined }, chartWidget]);

            testEpic(
                cleanupAndReapplyFilterWidgetInteractionsEpic,
                1,
                [insertWidget(filterWidget, 'floating')],
                (actions) => {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(UPDATE_PROPERTY);
                    expect(actions[0].id).toBe(CHART_WIDGET_ID);
                    expect(actions[0].key).toBe('charts[0].xAxisOpts[1].appliedCurrentTime');
                    expect(actions[0].value).toBe(null);
                },
                state,
                done
            );
        });
    });
});
