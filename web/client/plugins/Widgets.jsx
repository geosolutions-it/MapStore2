/*
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import {connect} from 'react-redux';
import {createSelector} from 'reselect';
import {compose, defaultProps, withHandlers, withProps, withPropsOnChange, withState} from 'recompose';
import { withResizeDetector } from 'react-resize-detector';
import {createPlugin} from '../utils/PluginsUtils';
import usePluginItems from '../hooks/usePluginItems';

import {mapIdSelector} from '../selectors/map';
import {
    dependenciesSelector,
    getFloatingWidgets,
    getFloatingWidgetsLayout,
    getMaximizedState,
    getVisibleFloatingWidgets,
    isTrayEnabled,
    getTblWidgetZoomLoader
} from '../selectors/widgets';
import {
    changeLayout,
    deleteWidget,
    editWidget,
    exportCSV,
    toggleCollapse,
    toggleCollapseAll,
    toggleMaximize,
    updateWidgetProperty,
    init
} from '../actions/widgets';
import editOptions from './widgets/editOptions';
import autoDisableWidgets from './widgets/autoDisableWidgets';

const RIGHT_MARGIN = 55;

import WidgetsViewBase from '../components/widgets/view/WidgetsView';
import {mapLayoutValuesSelector} from "../selectors/maplayout";

const WidgetsView =
compose(
    connect(
        createSelector(
            mapIdSelector,
            getVisibleFloatingWidgets,
            getFloatingWidgetsLayout,
            getMaximizedState,
            dependenciesSelector,
            (state) => mapLayoutValuesSelector(state, { right: true}),
            state => state.browser && state.browser.mobile,
            getFloatingWidgets,
            getTblWidgetZoomLoader,
            (id, widgets, layouts, maximized, dependencies, mapLayout, isMobileAgent, dropdownWidgets, recordZoomLoading) => ({
                id,
                widgets,
                layouts,
                maximized,
                dependencies,
                mapLayout,
                isMobileAgent,
                dropdownWidgets,
                recordZoomLoading
            })
        ), {
            editWidget,
            updateWidgetProperty,
            exportCSV,
            toggleCollapse,
            toggleCollapseAll,
            toggleMaximize,
            deleteWidget,
            onLayoutChange: changeLayout
        }
    ),
    // functionalities concerning auto-resize, layout and style.
    compose(
        withResizeDetector,
        withProps(({ isMobileAgent, width, mapLayout, singleWidgetLayoutBreakpoint = 1024 }) => {
            const rightOffset = mapLayout?.right ?? 0;
            const isSingleWidgetLayout = isMobileAgent || width <= singleWidgetLayoutBreakpoint;
            const leftOffset = isSingleWidgetLayout ? 0 : 500;
            const viewWidth = width - (rightOffset + RIGHT_MARGIN + leftOffset);
            const backgroundSelectorOffset = isSingleWidgetLayout ? (isMobileAgent ? 40 : 60) : 0;
            return {
                backgroundSelectorOffset,
                isSingleWidgetLayout,
                gridKey: isSingleWidgetLayout ? 'single' : 'desktop',
                viewWidth,
                rightOffset,
                leftOffset,
                singleWidgetLayoutBreakpoint
            };
        }),
        withProps(({
            width,
            rowHeight,
            rowHeightGap = 20,
            cols,
            height,
            maximized,
            leftOffset,
            viewWidth,
            isSingleWidgetLayout,
            singleWidgetLayoutMaxHeight = 300,
            singleWidgetLayoutMinHeight = 200,
            backgroundSelectorOffset
        } = {}) => {
            const commonProps = {
                className: "on-map",
                useDefaultWidthProvider: false
            };
            const baseStyle = {
                left: leftOffset + 'px',
                bottom: 35 + backgroundSelectorOffset,
                width: viewWidth + 'px',
                position: 'absolute',
                zIndex: 50
            };
            const defaultLayoutProps = {
                cols: cols || { md: 6, xxs: 1 },
                ...(width ? { width: viewWidth - 1 } : {})
            };

            if (maximized?.widget) {
                return {
                    ...commonProps,
                    width,
                    rowHeight: height - 50,
                    breakpoints: { xxs: 0 },
                    cols: { xxs: 1 },
                    style: {
                        width: '100%',
                        height: '100%',
                        marginTop: 0,
                        bottom: 'auto',
                        top: 0,
                        left: 0,
                        position: 'absolute',
                        zIndex: 1330
                    }
                };
            }

            const topOffset = 40;

            if (isSingleWidgetLayout) {
                const availableHeight = (height - backgroundSelectorOffset - topOffset) / 2;
                const rowHeightRecalculated = Math.min(singleWidgetLayoutMaxHeight, Math.max(singleWidgetLayoutMinHeight, availableHeight));
                return {
                    ...commonProps,
                    ...defaultLayoutProps,
                    rowHeight: rowHeightRecalculated,
                    breakpoints: { xxs: 0 },
                    style: { ...baseStyle, height: rowHeightRecalculated }
                };
            }
            const rowsCount = 4;
            const availableHeight = height - backgroundSelectorOffset - topOffset;
            const rowHeightRecalculated = Math.floor(availableHeight / rowsCount - rowHeightGap);
            const rowSpacing = rowHeightGap / 2;
            const baseHeight = Math.floor(height / (rowHeightRecalculated + rowSpacing)) * (rowHeightRecalculated + rowSpacing);
            return {
                ...commonProps,
                ...defaultLayoutProps,
                // the map does not scroll, so the grid has to end where the visible area ends
                maxRows: rowsCount,
                rowHeight: rowHeight || rowHeightRecalculated,
                breakpoints: { md: 0 },
                style: { ...baseStyle, height: baseHeight }
            };
        })
    ),
    /* toolsOptions configurations support
     * Provide functionalities to manage widgets tools visibility.
     */
    compose(
        defaultProps({
            toolsOptions: {
                showPin: "user.role===ADMIN", // users can lock widgets to disable editing, move and collapse
                seeHidden: "user.role===ADMIN", // users that can see the hidden widgets (hidden with hide tool, visible only to the users that has showHide = true)
                showHide: false, // show the hide tool in menu
                showCollapse: true,
                showMaximize: true
            }
        }),
        // allow to customize toolsOptions object, with rules. see accessRuleParser
        editOptions("toolsOptions", { asObject: true }),
        // do not show collapse if tray is not present
        compose(
            connect(createSelector(isTrayEnabled, tray => ({ tray }))),
            withPropsOnChange(
                ["toolsOptions", "tray"],
                ({toolsOptions, tray}) => ({
                    toolsOptions: toolsOptions ? {
                        ...toolsOptions,
                        showCollapse: toolsOptions.showCollapse && tray
                    } : toolsOptions
                })
            )
        ),
        // hide hidden widgets to user has not access to
        withPropsOnChange(
            ["widgets", "toolsOptions"],
            ({ widgets = [], toolsOptions = {}}) => ({
                widgets: widgets.filter(({ hide }) => hide ? toolsOptions.seeHidden : true)
            })
        ),
        // making only one widget displayed at a time for mobile view
        compose(
            // add state to store currently selected widget
            withState('activeWidget', 'setActiveWidget', false),
            withHandlers({
                toggleCollapse: props => (w) => {
                    const showWidget = props.widgets?.find(el => el.id === props.activeWidget?.id);
                    if (props.isSingleWidgetLayout && showWidget) {
                        props.toggleCollapseAll();
                    } else {
                        props.toggleCollapse(w);
                    }
                }
            }),
            // adjust dropdown options according to the widgets visibility for the user
            withPropsOnChange(
                ["dropdownWidgets", "toolsOptions"],
                ({ dropdownWidgets = [], toolsOptions = {}}) => ({
                    dropdownWidgets: dropdownWidgets.filter(({ hide }) => hide ? toolsOptions.seeHidden : true)
                })
            ),
            // set default active widget whenever set of widgets has changed and singleWidgetLayout is used
            withPropsOnChange(
                ["widgets", "isSingleWidgetLayout", "id"],
                ({widgets, isSingleWidgetLayout, activeWidget, setActiveWidget}) => {
                    if (widgets.length && isSingleWidgetLayout && !activeWidget) {
                        setActiveWidget(widgets[0]);
                    }
                }
            ),
            withPropsOnChange(
                ['activeWidget', 'isSingleWidgetLayout', 'widgets'],
                ({
                    activeWidget,
                    dropdownWidgets,
                    isSingleWidgetLayout,
                    widgets,
                    toolsOptions,
                    layouts,
                    setActiveWidget
                }) => {
                    if (activeWidget && isSingleWidgetLayout && widgets.length) {
                        // activeWidget is a copy taken on selection, the updated widget is in the list
                        const currentWidget = dropdownWidgets.find(({ id }) => id === activeWidget.id) ?? activeWidget;
                        const widget = {
                            ...currentWidget,
                            options: {
                                activeWidget: currentWidget,
                                dropdownWidgets,
                                ...(currentWidget.options ?? {}),
                                singleWidget: true,
                                setActiveWidget
                            }
                        };
                        return {
                            canEdit: false,
                            toolsOptions: {
                                ...toolsOptions,
                                showPin: false
                            },
                            layouts: {
                                ...layouts,
                                // maps saved on desktop may not have this layout
                                xxs: [{ i: currentWidget.id, x: 0, y: 0, w: 1, h: 1 }]
                            },
                            onLayoutChange: () => {},
                            widgets: [widget]
                        };
                    }
                    return false;
                }
            )
        )
    )
)(WidgetsViewBase);


const Widgets = (props, context) => {
    const { loadedPlugins } = context;

    useEffect(() => {
        props.onMount(props.pluginCfg?.defaults);
    }, [props.onMount, props.pluginCfg?.defaults]);

    const configuredItems = usePluginItems({ items: props.items, loadedPlugins });
    const customWidgets = configuredItems.filter(configuredItem => configuredItem.target === 'widget');

    return props.enabled
        ? <WidgetsView {...props } customWidgets={customWidgets} />
        : null;
};
Widgets.propTypes = {
    enabled: PropTypes.bool,
    enableZoomInTblWidget: PropTypes.bool
};
Widgets.contextTypes = {
    loadedPlugins: PropTypes.object
};
Widgets.defaultProps = {
    enabled: true,
    enableZoomInTblWidget: true
};
/**
 * Renders widgets on the map.
 * @memberof plugins
 * @name Widgets
 * @class
 * @prop {object} [toolsOptions] options to show and manage widgets tools. Widget tools are buttons available in some widgets. Any entry of this object can be configured using accessRules.
 *       Access rules can be defined using the syntax (@see components.misc.enhancers.security.accessRuleParser).
 *       The accessible parts of the state are `{mapInfo: {canEdit, canDelete...}, user: {role: "USER"}}`. So you can define rules like this:
 *       ```
 *       {showPin: ["__OR__", "user.role===ADMIN", "mapInfo.canEdit"]}
 *       ```
 * @prop {boolean|string|array} [toolsOptions.showPin] show lock tool. By default is visible only to the admin
 * @prop {boolean|string|array} [toolsOptions.showHide] show the "hide tool" for the widget (the tool allows to hide the widget to users that have `seeHidden=false` ). By default is false, in the most common case it should be the same of `seeHidden`.
 * @prop {boolean|string|array} [toolsOptions.seeHidden] hides the widgets under particular conditions
 * @prop {number} cfg.rowHeight Rows have a static height
 * @prop {number} cfg.rowHeightGap 20 by default. Describe the margin from bottom used to calculate the rowHeight. Useful if the layout has some CSS customization
 * @prop {object} cfg.cols Number of columns in this layout. default is { md: 6, xxs: 1 }
 * @prop {object} cfg.defaults options that are used to initialize the plugin when mounted
 * @prop {object} cfg.defaults.initialSize new widget's default sizes in grid units. It contains 2 integers, `w` and `h`, representing the initial size of the new widget. This is useful when customizing `rowHeight` and/or `cols`, to generate a widget with a proportionated size.
 * @prop {object[]} [items] additional plugin items that can be injected into the Widgets plugin.
 * Items with `target: "widget"` provide custom widget components resolved by the plugin container system.
 * @prop {string} [items[].target] item target. Use `widget` to register a custom widget component for the Widgets plugin.
 * @prop {string} [items[].type] custom widget identifier used to match a custom widget configuration.
 * @prop {React.Component} [items[].Component] React component rendered inside the standard widget frame for a matching custom widget.
 * @example
 * ```
 * {
 *   "name": "Widgets",
 *   "cfg": {
 *     "cols": { "md": 48, "xxs": 1 },
 *     "rowHeight": 10,
 *     "defaults": {
 *       "initialSize": {
 *         "h": 8,
 *         "w": 8
 *       }
 *     }
 *   }
 * }
 * ```
 * @prop {object} [dateFormats] object containing custom formats for date/time attribute types ( in [ISO_8601](https://en.wikipedia.org/wiki/ISO_8601)  format). Once specified, custom formats will be applied for specific attribute types in Table widget. Following keys are supported: `date-time`, `date`, `time`. Example:
 * ```
 * "dateFormats": {
 *    "date-time": "MM DD YYYY - HH:mm:ss",
 *    "date": "MM DD YYYY",
 *    "time": "HH:mm:ss"
 * }
 * ```
 * Custom widget support:
 * @example
 * ```
 * {
 *   "items": [
 *     {
 *       "target": "widget",
 *       "type": "Type1",
 *       "Component": CustomWidgetContent
 *     }
 *   ]
 * }
 * ```
 * To render a custom widget, a widget entry with `widgetType: "custom"` and a `type`
 * matching the injected item should exist in the widgets list. A custom widget entry
 * can be added from any plugin using the `/actions/widgets/insertWidget` action.
 * Custom widget content is managed by the external plugin that injects the component,
 * while drag, visibility, header tools, and expand / minimize behavior are maintained
 * by the shared widget frame.
 */

const WidgetsPlugin = connect(null, {onMount: init}
)(autoDisableWidgets(Widgets));

export default createPlugin("WidgetsPlugin", {
    component: WidgetsPlugin,
    containers: {
        TOC: {
            doNotHide: true,
            name: "Widgets"
        }
    },
    reducers: {
        widgets: require('../reducers/widgets').default
    },
    epics: {
        ...require('../epics/widgets').default,
        ...require('../epics/interactions').default
    }
});
