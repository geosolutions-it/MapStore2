/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import { Glyphicon } from 'react-bootstrap';
import { connect } from 'react-redux';
import { createStructuredSelector } from 'reselect';

import {
    closeDock,
    selectTimeSeriesLayer,
    setup,
    tearDown,
    toggleTimeSeriesTool
} from './actions/timeSeries';
import Message from '../../components/I18N/Message';
import * as epics from './epics/timeSeries';
import timeSeries from './reducers/timeSeries';
import { currentLocaleSelector } from '../../selectors/locale';
import { mapLayoutValuesSelector } from '../../selectors/maplayout';
import {
    errorSelector,
    isLoadingSelector,
    isTimeSeriesEnabledSelector,
    pointSelector,
    resolvedTimeRangeSelector,
    resultSelector,
    selectedTimeSeriesLayerSelector,
    supportedTimeSeriesLayersSelector
} from './selectors/timeSeries';
import { createPlugin } from '../../utils/PluginsUtils';
import { CONTROL_NAME } from './constants';
import GlobalSpinner from '../../components/misc/spinners/GlobalSpinner/GlobalSpinner';
import TimeSeriesContainer from './containers/TimeSeries';

/**
 * Lifecycle wrapper that triggers initial ncWMS capability probing on mount and cleans up on unmount
 * @param {object} props - The props of the component
 * @param {function} props.onSetup - Callback triggered on mount to probe WMS endpoints
 * @param {function} props.onTearDown - Callback triggered on unmount to clean up tool state
 */
const TimeSeriesMain = ({
    onSetup,
    onTearDown,
    ...props
}) => {
    useEffect(() => {
        onSetup();
        return () => {
            onTearDown();
        };
    }, []);

    return <TimeSeriesContainer {...props} />;
};

TimeSeriesMain.propTypes = {
    onSetup: PropTypes.func,
    onTearDown: PropTypes.func
};

const TimeSeriesComponent = connect(
    createStructuredSelector({
        currentLocale: currentLocaleSelector,
        dockStyle: (state) => mapLayoutValuesSelector(state, { height: true, right: true }, true),
        enabled: isTimeSeriesEnabledSelector,
        error: errorSelector,
        layers: supportedTimeSeriesLayersSelector,
        loading: isLoadingSelector,
        point: pointSelector,
        resolvedTimeRange: resolvedTimeRangeSelector,
        result: resultSelector,
        selectedLayer: selectedTimeSeriesLayerSelector
    }),
    {
        onCloseDock: closeDock,
        onSelectLayer: selectTimeSeriesLayer,
        onSetup: setup,
        onTearDown: tearDown
    }
)(TimeSeriesMain);

/**
 * Queries GeoServer ncWMS `GetTimeSeries` for a clicked point on time-enabled WMS coverage layers
 * and renders an interactive Plotly time-series chart with CSV and PNG download.
 *
 * @name TimeSeries
 * @memberof plugins
 * @class
 */
export default createPlugin(
    'TimeSeries',
    {
        component: TimeSeriesComponent,
        options: {
            disablePluginIf: "{state('mapType') === 'cesium'}"
        },
        containers: {
            SidebarMenu: {
                name: CONTROL_NAME,
                position: 2110,
                doNotHide: true,
                text: <Message msgId="timeSeries.title" />,
                tooltip: 'timeSeries.tooltip',
                icon: <Glyphicon glyph="chart" />,
                action: () => toggleTimeSeriesTool(),
                priority: 1,
                selector: (state) => {
                    const active = isTimeSeriesEnabledSelector(state);
                    return {
                        bsStyle: active ? 'primary' : 'tray',
                        active
                    };
                }
            },
            BurgerMenu: {
                name: CONTROL_NAME,
                position: 2110,
                doNotHide: true,
                text: <Message msgId="timeSeries.title" />,
                tooltip: 'timeSeries.tooltip',
                icon: <Glyphicon glyph="chart" />,
                action: () => toggleTimeSeriesTool(),
                priority: 2,
                toggle: true
            },
            Toolbar: {
                name: 'TimeSeries-spinner',
                alwaysVisible: true,
                position: 1,
                tool: connect((state) => ({
                    loading: isLoadingSelector(state)
                }))(GlobalSpinner)
            }
        },
        reducers: { timeSeries },
        epics
    }
);
