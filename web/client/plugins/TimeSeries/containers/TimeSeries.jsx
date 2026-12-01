/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { saveAs } from 'file-saver';
import ContainerDimensions from 'react-container-dimensions';
import {
    Alert,
    Button as ButtonRB,
    ControlLabel,
    FormGroup,
    Glyphicon
} from 'react-bootstrap';
import Select from 'react-select';

import Chart from '../../../components/charts/WidgetChart';
import Message from '../../../components/I18N/Message';
import tooltip from '../../../components/misc/enhancers/tooltip';
import LoadingView from '../../../components/misc/LoadingView';
import ResponsivePanel from '../../../components/misc/panels/ResponsivePanel';
import { DEFAULT_PANEL_WIDTH } from '../../../utils/LayoutUtils';
import { getTitle } from '../../../utils/LayersUtils';
import { createCursorLine, formatCoord } from '../utils/TimeSeriesUtils';

const Button = tooltip(ButtonRB);

/**
 * TimeSeries container
 * @param {object} props - The props of the component
 * @param {string} props.currentLocale - Current locale code used for localized layer titles
 * @param {object} props.dockStyle - Map layout dock offset styling
 * @param {boolean} props.enabled - Whether the TimeSeries dock panel is open
 * @param {object} props.error - Error descriptor returned by the latest query
 * @param {object[]} props.layers - Visible layers eligible for ncWMS GetTimeSeries queries
 * @param {boolean} props.loading - Whether a GetTimeSeries request is in flight
 * @param {object} props.point - Picked map coordinate point containing `latlng`
 * @param {object} props.resolvedTimeRange - Resolved Timeline cursor and time range parameters
 * @param {object} props.result - Parsed CSV observations and query metadata
 * @param {object} props.selectedLayer - Currently active target WMS layer
 * @param {function} props.onCloseDock - Callback to close the dock panel
 * @param {function} props.onSelectLayer - Callback when a target layer is selected
 */
const TimeSeriesContainer = ({
    currentLocale,
    dockStyle,
    enabled,
    error,
    layers,
    loading,
    point,
    resolvedTimeRange,
    result,
    selectedLayer,
    onCloseDock,
    onSelectLayer
}) => {
    const layerOptions = useMemo(() =>
        (layers || []).map((layer) => ({
            value: layer.id,
            label: getTitle(layer.title, currentLocale) || layer.name || layer.id
        })),
    [layers, currentLocale]);

    const selectedLayerTitle = useMemo(() =>
        selectedLayer ? (getTitle(selectedLayer.title, currentLocale) || selectedLayer.name || selectedLayer.id) : '',
    [selectedLayer, currentLocale]);

    const rows = result?.rows || [];
    const validCount = useMemo(() => rows.filter((r) => r.value !== null && r.value !== undefined).length, [rows]);
    const nodataCount = rows.length - validCount;

    const displayTimeParam = resolvedTimeRange?.cursorTime || result?.timeParam;

    const chartOptions = useMemo(() => {
        const cursorTimes = resolvedTimeRange?.isTimelineRange
            ? [...new Set([resolvedTimeRange?.start, resolvedTimeRange?.end].filter(Boolean))]
            : [resolvedTimeRange?.cursorTime].filter(Boolean);
        const shapes = cursorTimes.map(createCursorLine);

        return {
            traces: [{
                id: 'time-series-trace',
                type: 'line',
                name: result?.seriesName || selectedLayerTitle || 'Value',
                style: {
                    mode: 'lines+markers',
                    connectgaps: false,
                    line: { color: '#078aa3', width: 2 },
                    marker: { size: 5 }
                },
                options: {
                    groupByAttributes: 'time',
                    aggregationAttribute: 'value'
                }
            }],
            xAxisOpts: [{
                id: 0,
                type: 'date',
                angle: 0,
                hide: false,
                title: result?.xLabel || 'Time (UTC)',
                fontSize: 11
            }],
            yAxisOpts: [{
                id: 0,
                title: result?.yLabel || 'Value',
                format: '~g',
                tickSuffix: result?.unit ? ` ${result.unit}` : '',
                hide: false,
                fontSize: 11
            }],
            layout: {
                hovermode: 'x unified',
                shapes
            },
            legend: false,
            cartesian: true
        };
    }, [
        result,
        selectedLayerTitle,
        resolvedTimeRange?.cursorTime,
        resolvedTimeRange?.isTimelineRange,
        resolvedTimeRange?.start,
        resolvedTimeRange?.end
    ]);

    const handleDownload = () => {
        if (!result) {
            return;
        }
        saveAs(
            new Blob([result.rawCsv || ''], { type: 'text/csv;charset=utf-8' }),
            result.filename || 'timeseries.csv'
        );
    };

    const chartBody = result ? (
        <div className="time-series-chart-container">
            {rows.length > 0 && validCount > 0 ? (
                <ContainerDimensions>
                    {({ width }) => (
                        <div style={{ width }}>
                            <Chart
                                {...chartOptions}
                                height={340}
                                width={width}
                                data={[rows]}
                            />
                        </div>
                    )}
                </ContainerDimensions>
            ) : (
                <Alert bsStyle="info" className="time-series-alert">
                    <Message msgId={rows.length > 0 ? 'timeSeries.allNodata' : 'timeSeries.noDataInRange'} />
                </Alert>
            )}
        </div>
    ) : null;

    return enabled ? (
        <ResponsivePanel
            dock
            containerId="time-series-tool-container"
            containerStyle={dockStyle}
            bsStyle="primary"
            position="right"
            title={<Message key="title" msgId="timeSeries.title" />}
            glyph="chart"
            size={DEFAULT_PANEL_WIDTH}
            open={enabled}
            onClose={onCloseDock}
        >
            <div className="time-series-dock-body">
                {!layers?.length ? (
                    <Alert bsStyle="info" className="time-series-alert">
                        <Message msgId="timeSeries.noSupportedLayers" />
                    </Alert>
                ) : (
                    <>
                        <FormGroup bsSize="small">
                            <ControlLabel><Message msgId="timeSeries.layerLabel" /></ControlLabel>
                            {layers.length > 1 ? (
                                <Select
                                    clearable={false}
                                    searchable={false}
                                    value={selectedLayer?.id}
                                    options={layerOptions}
                                    onChange={(opt) => opt && onSelectLayer(opt.value)}
                                />
                            ) : (
                                <div className="time-series-layer-badge">{selectedLayerTitle}</div>
                            )}
                        </FormGroup>

                        {!point && !loading && !error ? (
                            <Alert bsStyle="info" className="time-series-alert">
                                <Glyphicon glyph="map-marker" />{' '}
                                <Message msgId="timeSeries.clickHint" msgParams={{ layerTitle: selectedLayerTitle }} />
                            </Alert>
                        ) : null}

                        {error ? (
                            <Alert bsStyle="danger" className="time-series-alert">
                                {error.msgId ? <Message msgId={error.msgId} /> : error.message}
                            </Alert>
                        ) : null}

                        {loading ? <LoadingView /> : chartBody}

                        {!loading && result ? (
                            <div className="time-series-meta">
                                <table className="data-used">
                                    <tbody>
                                        <tr>
                                            <td><Message msgId="timeSeries.meta.coordinates" /></td>
                                            <td>
                                                {formatCoord(result.point?.latlng?.lat)}, {formatCoord(result.point?.latlng?.lng)}
                                            </td>
                                        </tr>
                                        <tr>
                                            <td><Message msgId="timeSeries.meta.observations" /></td>
                                            <td>
                                                {validCount}
                                                {nodataCount > 0 ? ` (+${nodataCount} nodata)` : ''}
                                            </td>
                                        </tr>
                                        {resolvedTimeRange?.isTimelineRange ? (
                                            <>
                                                <tr>
                                                    <td><Message msgId="timeSeries.meta.startTime" /></td>
                                                    <td>{resolvedTimeRange?.start || result?.start}</td>
                                                </tr>
                                                <tr>
                                                    <td><Message msgId="timeSeries.meta.endTime" /></td>
                                                    <td>{resolvedTimeRange?.end || result?.end}</td>
                                                </tr>
                                            </>
                                        ) : (
                                            <tr>
                                                <td><Message msgId="timeSeries.meta.timeParam" /></td>
                                                <td>{displayTimeParam}</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        ) : null}

                        {!loading && result && rows.length > 0 ? (
                            <div className="time-series-download">
                                <Button
                                    bsStyle="primary"
                                    className="export"
                                    onClick={handleDownload}
                                    tooltipId="timeSeries.downloadTooltip"
                                    tooltipPosition="top"
                                >
                                    <Glyphicon glyph="download" /> <Message msgId="timeSeries.download" />
                                </Button>
                            </div>
                        ) : null}
                    </>
                )}
            </div>
        </ResponsivePanel>
    ) : null;
};

TimeSeriesContainer.propTypes = {
    currentLocale: PropTypes.string,
    dockStyle: PropTypes.object,
    enabled: PropTypes.bool,
    error: PropTypes.object,
    layers: PropTypes.array,
    loading: PropTypes.bool,
    point: PropTypes.object,
    resolvedTimeRange: PropTypes.object,
    result: PropTypes.object,
    selectedLayer: PropTypes.object,
    onCloseDock: PropTypes.func,
    onSelectLayer: PropTypes.func
};

export default TimeSeriesContainer;
