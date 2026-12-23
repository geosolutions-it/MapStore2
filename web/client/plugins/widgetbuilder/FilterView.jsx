/*
 * Copyright 2025, GeoSolutions.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { compose } from 'recompose';
import { connect } from 'react-redux';
import moment from 'moment';
import isNil from 'lodash/isNil';
import { Button, Glyphicon, OverlayTrigger, Tooltip } from 'react-bootstrap';
import { applyFilterWidgetInteractions } from '../../actions/interactions';
import filterWidgetEnhancer from '../../components/widgets/enhancers/filterWidget';
import LoadingSpinner from '../../components/misc/LoadingSpinner';
import FilterTitle from '../../components/widgets/builder/wizard/filter/FilterTitle';
import FilterSelectAllOptions from '../../components/widgets/builder/wizard/filter/FilterSelectAllOptions';
import FilterItemToolbar from '../../components/widgets/widget/FilterItemToolbar';
import Message from '../../components/I18N/Message';
import HTML from '../../components/I18N/HTML';
import FilterCheckboxList from '../../components/widgets/builder/wizard/filter/FilterCheckboxList';
import FilterChipList from '../../components/widgets/builder/wizard/filter/FilterChipList';
import FilterDropdownList from '../../components/widgets/builder/wizard/filter/FilterDropdownList';
import FilterSwitchList from '../../components/widgets/builder/wizard/filter/FilterSwitchList';
import FilterSlider from '../../components/widgets/builder/wizard/filter/FilterSlider';
import FilterNoSelectableItems from '../../components/widgets/builder/wizard/filter/FilterNoSelectableItems';
import FilterRange from '../../components/widgets/builder/wizard/filter/FilterRange';
import InfoPopover from '../../components/widgets/widget/InfoPopover';
import { getWidgetByDependencyPath } from '../../utils/WidgetsUtils';
import { isMapTimeTarget, TARGET_TYPES, getConnectedActiveTargets } from '../../utils/InteractionUtils';
import Text from '../../components/layout/Text';
import FlexBox from '../../components/layout/FlexBox';
import { isFilterSelectionValid } from './utils/filterBuilder';
import { getFilterLabelAttribute } from '../../utils/FilterEventUtils';
import { formatAttributeValue } from '../../utils/AttributeFormatUtils';
import isEqual from 'lodash/isEqual';
import { isRangeFilter, getFullRangeSelections, RANGE_SELECTION_MODE, RANGE_ENDS } from '../../utils/FilterRangeUtils';

const toIsoTime = (value) => {
    if (value === undefined || value === null || value === '') {
        return '';
    }
    const normalized = moment.utc(value);
    return normalized.isValid() ? normalized.toISOString() : String(value);
};

const NoTargetInfo = ({ interactions = [], inactiveInteractionIds = [], activeTargets = {} }) => {
    const connectedActiveTargets = useMemo(() =>
        getConnectedActiveTargets({
            interactions,
            activeTargets,
            inactiveInteractionIds
        }),
    [activeTargets, inactiveInteractionIds, interactions]);

    // display the list of layers/widgets affected by the filter when there are active interactions
    const hasActiveInteractions = connectedActiveTargets.length > 0;
    if (hasActiveInteractions) {
        return null;
    }
    return (<InfoPopover
        bsStyle="warning"
        glyph="warning-sign"
        placement="top"
        popoverStyle={{ maxWidth: 450 }}
        text={
            <HTML
                msgId={
                    interactions.length === 0
                        ? "widgets.filterWidget.noInteractionsInfo"
                        : "widgets.filterWidget.noTargetsInfo"
                }
            />}
    />
    );
};

const DisabledFilterInfo = ({ interactions = [], activeTargets = {}, targetsWithDisabledFilter = {} }) => {
    const connectedActiveTargetsWithDisabledFilter = useMemo(() =>
        getConnectedActiveTargets({
            interactions,
            activeTargets,
            targetsWithDisabledFilter,
            withDisabledFilter: true
        }),
    [activeTargets, interactions, targetsWithDisabledFilter]);

    if (connectedActiveTargetsWithDisabledFilter.length === 0) {
        return null;
    }
    return (
        <InfoPopover
            bsStyle="warning"
            glyph="warning-sign"
            placement="top"
            popoverStyle={{ maxWidth: 450 }}
            text={<HTML msgId="widgets.filterWidget.connectedLayerFilterDisabledInfo" />}
        />
    );
};

const UnsupportedVariantInfo = ({ variant }) => (
    <div
        className="ms-filter-view-unsupported-variant"
        style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 20px',
            textAlign: 'center',
            color: '#999'
        }}
    >
        <Glyphicon glyph="warning-sign" style={{ fontSize: '48px', marginBottom: '16px' }} />
        <div style={{ fontSize: '14px', maxWidth: '400px' }}>
            <Message
                msgId="widgets.filterWidget.unsupportedVariantMessage"
                msgParams={{ variant }}
            />
        </div>
    </div>
);

const MapTimeRangeDisabledInfo = () => (
    <div className="ms-filter-view-map-time-range-disabled">
        <Glyphicon glyph="warning-sign" className="ms-filter-view-map-time-range-disabled-icon" />
        <div className="ms-filter-view-map-time-range-disabled-message">
            <Message msgId="widgets.filterWidget.mapTimeRangeDisabledMessage" />
        </div>
    </div>
);

const ConnectedLayerTitles = ({
    filterData,
    interactions,
    activeTargets,
    inactiveInteractionIds,
    locale
}) => {
    let activeLayers = useMemo(() =>
        getConnectedActiveTargets({
            interactions,
            activeTargets,
            inactiveInteractionIds,
            locale,
            asLayerTitles: true
        }),
    [activeTargets, inactiveInteractionIds, interactions, locale]);
    activeLayers = [...new Set(activeLayers)];

    if (activeLayers.length === 0) return null;

    return (
        <FlexBox gap="xs" centerChildrenVertically className="ms-filter-layers">
            <Glyphicon glyph="1-layer" className="ms-filter-layers-icon" />
            <Text fontSize="sm" key={filterData.id + '-title'}>{activeLayers.join(', ')}</Text>
        </FlexBox>
    );
};

const ApplyInteractionOutOfSyncInfo = connect()(
    ({ outOfSync = {}, messageId, buttonId, dispatch }) => {
        const [debouncedState, setDebouncedState] = useState(outOfSync);
        const timeoutRef = useRef(null);
        const DEBOUNCE_MS = 300;

        // Debounce: out-of-sync state is derived from interaction selection vs applied style;
        // it takes time for effects to run, so values can briefly be different during transitions.
        useEffect(() => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
            timeoutRef.current = setTimeout(() => {
                setDebouncedState(outOfSync);
                timeoutRef.current = null;
            }, DEBOUNCE_MS);
            return () => {
                if (timeoutRef.current) {
                    clearTimeout(timeoutRef.current);
                }
            };
        }, [outOfSync]);

        const { showBanner, actionParams } = debouncedState;
        if (!showBanner || !actionParams) {
            return null;
        }
        return (
            <OverlayTrigger
                placement="top"
                overlay={
                    <Tooltip id="filter-style-out-of-sync-hover">
                        <Message msgId="widgets.filterWidget.clickToSeeInfo" />
                    </Tooltip>
                }
            >
                <span>
                    <InfoPopover
                        bsStyle="warning"
                        glyph="warning-sign"
                        placement="top"
                        popoverStyle={{ maxWidth: 450 }}
                        trigger={['click']}
                        text={
                            <div>
                                <HTML msgId={messageId} />
                                <div style={{ marginTop: 8 }}>
                                    <Button
                                        bsStyle="primary"
                                        bsSize="small"
                                        onClick={() => dispatch(applyFilterWidgetInteractions(actionParams.widgetId, actionParams.target, actionParams.filterId))}
                                    >
                                        <Message msgId={buttonId} />
                                    </Button>
                                </div>
                            </div>
                        }
                    />
                </span>
            </OverlayTrigger>
        );
    }
);

const RANGE_SELECT_ALL_ITEMS = [{ id: 'range', label: '' }];

const componentMap = {
    checkbox: FilterCheckboxList,
    button: FilterChipList,
    dropdown: FilterDropdownList,
    'switch': FilterSwitchList,
    slider: FilterSlider
};
const FilterView = ({
    className,
    filterData,
    selections = [],
    currentTime,
    syncCurrentTime = false,
    timelineRangeEnabled = false,
    interactions = [],
    inactiveInteractionIds = [],
    activeTargets = {},
    targetsWithDisabledFilter = {},
    applyStyleOutOfSync = {},
    applyDimensionOutOfSync = {},
    showNoTargetsInfo,
    onSelectionChange = () => {},
    loading = false,
    missingParameters = false,
    selectableItems = [],
    onSelectableItemsChange = () => {},
    fetchError = false,
    showItemToolbar = false,
    onToggleDisabled,
    locale,
    onZoomToFilterExtent,
    widgets = [],
    rangeBounds
}) => {
    const layout = filterData?.layout ?? {};
    const isRange = isRangeFilter(filterData);
    const Component = isRange ? FilterRange : componentMap[layout.variant ?? 'checkbox'];
    const showUnsupportedVariantWarning = !Component;
    const forceSelection = layout.forceSelection === true;
    const hasMapTimeApplyDimension = syncCurrentTime && (interactions || []).some(interaction =>
        interaction?.plugged === true
        && interaction?.targetType === 'applyDimension'
        && isMapTimeTarget(interaction?.target?.nodePath)
    );
    const disableMapTimeSelection = hasMapTimeApplyDimension && timelineRangeEnabled;
    const showForceSelectionError = !isFilterSelectionValid(filterData, selections || []);
    const showSliderSingleItemError = layout.variant === 'slider' && selectableItems?.length === 1;
    const selectionSyncTimeoutRef = useRef(null);
    const currentSelection = Array.isArray(selections) ? selections : [];
    const filterDisabled = showItemToolbar && !!filterData?.disabled;

    const [isCollapsed, setIsCollapsed] = useState();
    const handleToggleCollapse = useCallback(() => setIsCollapsed(prev => !prev), []);

    const zoomToInteractions = useMemo(() => (interactions || [])
        .filter(interaction =>
            interaction?.plugged === true
                && interaction?.targetType === TARGET_TYPES.APPLY_ZOOM_TO
                && interaction?.configuration?.autoZoom !== true
        ),
    [interactions]);
    const zoomToMapNames = useMemo(() => zoomToInteractions
        .map(i => getWidgetByDependencyPath(i?.target?.nodePath, widgets)?.title)
        .filter(Boolean),
    [zoomToInteractions, widgets]);
    const showZoomButton = zoomToInteractions.length > 0;

    // "Select All" is the whole interval, so it is offered only when the filter has both ends.
    const hasRangeSelectAll = isRange && (layout.rangeEnds ?? RANGE_ENDS.BOTH) === RANGE_ENDS.BOTH;
    const fullRangeSelections = hasRangeSelectAll ? getFullRangeSelections(rangeBounds) : [];
    const labelAttribute = getFilterLabelAttribute(filterData);
    const displayItems = useMemo(() => {
        if (!labelAttribute?.format) {
            return selectableItems;
        }
        const { type, format } = labelAttribute;
        return (selectableItems || []).map(item => ({ ...item, label: String(formatAttributeValue(item.label, type, format, locale)) }));
    }, [selectableItems, labelAttribute?.type, labelAttribute?.format, locale]);

    useEffect(() => {
        if (typeof onSelectableItemsChange === 'function') {
            onSelectableItemsChange(selectableItems);
        }
    }, [onSelectableItemsChange, selectableItems]);

    useEffect(() => {
        setIsCollapsed(showItemToolbar && filterData?.layout?.defaultExpanded === false);
    }, [showItemToolbar, filterData?.layout?.defaultExpanded]);

    // Reverse sync: when the map timeline changes, drive the filter widget selection from `currentTime`. For now only on APPLY_DIMENSION's targetPath map.time
    useEffect(() => {
        if (selectionSyncTimeoutRef.current) {
            clearTimeout(selectionSyncTimeoutRef.current);
            selectionSyncTimeoutRef.current = null;
        }

        if (!hasMapTimeApplyDimension || disableMapTimeSelection || !currentTime || loading) {
            return () => {
                if (selectionSyncTimeoutRef.current) {
                    clearTimeout(selectionSyncTimeoutRef.current);
                    selectionSyncTimeoutRef.current = null;
                }
            };
        }

        // Debounce: avoid fighting rapid timeline updates while matching selectable items to the same instant.
        selectionSyncTimeoutRef.current = setTimeout(() => {
            const currentTimeIso = toIsoTime(currentTime);
            const matchedItem = (selectableItems || []).find(item =>
                toIsoTime(item?.id ?? item?.value) === currentTimeIso
            );
            const nextSelection = matchedItem ? [matchedItem.id] : [];
            const currentSelectionString = currentSelection.length > 0 ? String(currentSelection[0]) : '';
            const nextSelectionString = nextSelection.length > 0 ? String(nextSelection[0]) : '';

            if (matchedItem) {
                if (currentSelection.length !== 1 || currentSelectionString !== nextSelectionString) {
                    onSelectionChange(nextSelection);
                }
            } else if (currentSelection.length > 0) {
                // No dimension value matches map.time anymore — clear selection.
                onSelectionChange([]);
            }
        }, 250);

        return () => {
            if (selectionSyncTimeoutRef.current) {
                clearTimeout(selectionSyncTimeoutRef.current);
                selectionSyncTimeoutRef.current = null;
            }
        };
    }, [hasMapTimeApplyDimension, disableMapTimeSelection, currentTime, selectableItems, currentSelection, loading, onSelectionChange]);

    const onChangeSelections = useCallback((selectedValues) => {
        if (disableMapTimeSelection) {
            return;
        }
        // when force Selection is on, one item must be selected
        if (selectedValues?.length === 0 && layout.forceSelection) {
            return;
        }
        onSelectionChange(selectedValues);
    }, [disableMapTimeSelection, layout.forceSelection, onSelectionChange]);

    if (!filterData) {
        return null;
    }

    // Show message when required parameters are missing
    if (missingParameters) {
        return (
            <div className={[className].filter(Boolean).join(' ')}>
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '40px 20px',
                    textAlign: 'center',
                    color: '#999'
                }}>
                    <Glyphicon glyph="info-sign" style={{ fontSize: '48px', marginBottom: '16px' }} />
                    <div className="filter-view-widget-missing-parameter" style={{ fontSize: '14px', maxWidth: '400px' }}>
                        <Message msgId="widgets.filterWidget.missingParametersMessage" />
                    </div>
                </div>
            </div>
        );
    }

    // Show error message when fetch fails
    if (fetchError) {
        return (
            <div className={['ms-filter-builder-mock-previews', className].filter(Boolean).join(' ')}>
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '40px 20px',
                    textAlign: 'center'
                }}>
                    <Glyphicon glyph="warning-sign" style={{ fontSize: '48px', marginBottom: '16px' }} />
                    <div style={{ fontSize: '14px', maxWidth: '400px' }}>
                        <Message msgId="widgets.filterWidget.fetchError" />
                    </div>
                </div>
            </div>
        );
    }

    const getLayoutProps = () => {
        if (layout.variant === 'button') {
            return {
                layoutDirection: layout.direction,
                layoutMaxHeight: layout.maxHeight
            };
        }
        if (layout.variant === 'checkbox') {
            return {
                layoutDirection: layout.direction,
                layoutMaxHeight: layout.maxHeight
            };
        }
        if (layout.variant === 'switch') {
            return {
                layoutDirection: layout.direction,
                layoutMaxHeight: layout.maxHeight
            };
        }
        if (layout.variant === 'dropdown') {
            return {
                layoutMaxHeight: layout.maxHeight
            };
        }
        if (layout.variant === 'slider') {
            return {
                layoutMaxHeight: layout.maxHeight,
                showSelectedValue: layout.showSelectedValue ?? layout.showValueLabel !== false,
                showTicks: layout.showTicks !== false,
                tickValues: layout.tickValues,
                tickLabels: layout.tickLabels,
                tickAngle: layout.tickAngle
            };
        }
        return {};
    };

    // Apply title styling from layout.titleStyle
    const titleStyle = {
        ...(layout.titleStyle?.fontSize && { fontSize: `${layout.titleStyle.fontSize}px` }),
        ...(layout.titleStyle?.fontWeight && { fontWeight: layout.titleStyle.fontWeight }),
        ...(layout.titleStyle?.fontStyle && { fontStyle: layout.titleStyle.fontStyle }),
        ...(layout.titleStyle?.textColor && { color: layout.titleStyle.textColor })
    };
    const showSelectAll = layout.showSelectAll ?? true;
    const showTitle = !layout.titleDisabled;

    // Apply background color to the container
    const containerStyle = {
        position: 'relative',
        ...(layout.backgroundColor && { backgroundColor: layout.backgroundColor }),
        ...(layout.backgroundColor && { padding: '12px', borderRadius: '4px' })
    };

    const showNoTargetsInfoTool = showNoTargetsInfo ?? layout.showNoTargetsInfo ?? true;
    // No title means no row for the arrow, so force the filter open.
    const effectiveCollapsed = showTitle ? isCollapsed : false;
    const showConnectedLayers = (isNil(layout.showConnectedLayers) || layout.showConnectedLayers) && !effectiveCollapsed;

    return (
        <div className={['ms-filter-builder-mock-previews', className].filter(Boolean).join(' ')} style={containerStyle}>
            {loading && (
                <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(255, 255, 255, 0.7)',
                    zIndex: 10
                }}>
                    <LoadingSpinner />
                </div>
            )}
            <div className="ms-filter-selector-header">
                <FilterItemToolbar collapsed={effectiveCollapsed} filterData={filterData} onToggleCollapse={handleToggleCollapse} showCollapseToggle={showItemToolbar && showTitle}/>
                {showTitle
                    ? (
                        <span
                            key={filterData.id + '-title'}
                            className="ms-filter-title-wrap"
                        >
                            <FilterTitle
                                filterLabel={layout.label}
                                filterIcon={layout.icon}
                                filterNameStyle={titleStyle}
                                className="ms-filter-title"
                            />
                            {layout.description ? (
                                <InfoPopover
                                    glyph="info-sign"
                                    placement="top"
                                    popoverStyle={{ maxWidth: 450 }}
                                    text={layout.description}
                                />
                            ) : null}
                        </span>
                    )
                    : <span
                        className="ms-filter-title"
                        key={filterData.id + '-title'}
                    ></span> // Preserve space even if title is hidden

                }
                {showForceSelectionError && (
                    <OverlayTrigger
                        placement="top"
                        overlay={
                            <Tooltip id={`ms-filter-force-selections-tooltip-${filterData?.id || 'default'}`}>
                                <Message msgId="widgets.filterWidget.forceSelectionEnabledTooltip" />
                            </Tooltip>
                        }
                    >
                        <span style={{ display: 'inline-flex', alignItems: 'center' }}>
                            <Glyphicon glyph="warning-sign" style={{ color: '#d9534f' }} />
                        </span>
                    </OverlayTrigger>
                )}
                {
                    showNoTargetsInfoTool
                        ? <NoTargetInfo
                            key={filterData.id + '-no-targets-info'}
                            interactions={interactions}
                            inactiveInteractionIds={inactiveInteractionIds}
                            activeTargets={activeTargets}
                        />
                        : null
                }
                {
                    showNoTargetsInfoTool
                        ? <DisabledFilterInfo
                            key={filterData.id + '-disabled-filter-info'}
                            interactions={interactions}
                            activeTargets={activeTargets}
                            targetsWithDisabledFilter={targetsWithDisabledFilter}
                        />
                        : null
                }
                {
                    showNoTargetsInfoTool
                        ? <ApplyInteractionOutOfSyncInfo
                            key={filterData.id + '-apply-style-out-of-sync-info'}
                            outOfSync={applyStyleOutOfSync}
                            messageId="widgets.filterWidget.styleChangedByWidgetInfo"
                            buttonId="widgets.filterWidget.applyStyleFromWidgetButton"
                        />
                        : null
                }
                {
                    showNoTargetsInfoTool
                        ? <ApplyInteractionOutOfSyncInfo
                            key={filterData.id + '-apply-dimension-out-of-sync-info'}
                            outOfSync={applyDimensionOutOfSync}
                            messageId="widgets.filterWidget.dimensionChangedByWidgetInfo"
                            buttonId="widgets.filterWidget.applyDimensionFromWidgetButton"
                        />
                        : null
                }

                <div className="ms-filter-actions-wrap">
                    {showSelectAll && !showUnsupportedVariantWarning && !disableMapTimeSelection && !effectiveCollapsed && !filterDisabled && (
                        <FilterSelectAllOptions
                            key={filterData.id + '-select-all'}
                            // an interval has no items: Select All takes the whole interval, as a range of items does
                            items={isRange ? RANGE_SELECT_ALL_ITEMS : selectableItems}
                            selectedValues={selections || []}
                            onSelectionChange={onSelectionChange}
                            selectionMode={layout.selectionMode === RANGE_SELECTION_MODE && (!isRange || hasRangeSelectAll) ? 'multiple' : (isRange ? 'single' : layout.selectionMode)}
                            allowEmptySelection={!forceSelection}
                            {...(hasRangeSelectAll ? {
                                onSelectAll: () => onSelectionChange(fullRangeSelections),
                                allSelected: fullRangeSelections.length === 0 || isEqual(selections, fullRangeSelections)
                            } : {})}
                        />
                    )}
                    <FilterItemToolbar
                        filterData={filterData}
                        onToggleDisabled={onToggleDisabled}
                        onZoomToFilterExtent={onZoomToFilterExtent}
                        showDisableToggle={showItemToolbar}
                        showZoomButton={showZoomButton}
                        toolProps={{zoomToMapNames}}/>
                </div>
            </div>
            {
                showConnectedLayers ?
                    <ConnectedLayerTitles
                        activeTargets={activeTargets}
                        filterData={filterData}
                        inactiveInteractionIds={inactiveInteractionIds}
                        interactions={interactions}
                        locale={locale}
                    />
                    : null
            }
            {disableMapTimeSelection ? (
                <MapTimeRangeDisabledInfo />
            ) : showUnsupportedVariantWarning ? (
                <UnsupportedVariantInfo variant={layout.variant} />
            ) : isRange ? (
                !loading && !effectiveCollapsed && (
                    <FilterRange
                        key={filterData.id}
                        filterData={filterData}
                        bounds={rangeBounds}
                        selections={selections || []}
                        onSelectionChange={onChangeSelections}
                        locale={locale}
                        disabled={filterDisabled}
                    />
                )
            ) : selectableItems?.length > 0 ? (
                showSliderSingleItemError ? (
                    <div className="ms-filter-view-slider-error">
                        <Glyphicon glyph="warning-sign" className="ms-filter-view-slider-error-icon" />
                        <div className="ms-filter-view-slider-error-message">
                            <Message msgId="widgets.filterWidget.sliderSingleItemError" />
                        </div>
                    </div>
                ) : !effectiveCollapsed && (
                    <div style={filterDisabled ? { opacity: 0.5, pointerEvents: 'none' } : undefined}>
                        <Component
                            key={filterData.id}
                            items={displayItems}
                            selectionMode={layout.selectionMode}
                            selectedValues={selections || []}
                            onSelectionChange={onChangeSelections}
                            {...getLayoutProps()}
                        />
                    </div>)
            ) : (
                !loading && !effectiveCollapsed ? <FilterNoSelectableItems className="ms-filter-view-no-selectable-items" /> : null
            )}
        </div>
    );
};

FilterView.propTypes = {
    className: PropTypes.string,
    showNoTargetsInfo: PropTypes.bool,
    interactions: PropTypes.array,
    activeTargets: PropTypes.object,
    targetsWithDisabledFilter: PropTypes.object,
    applyStyleOutOfSync: PropTypes.shape({
        showBanner: PropTypes.bool,
        actionParams: PropTypes.shape({
            widgetId: PropTypes.string,
            target: PropTypes.string,
            filterId: PropTypes.string
        })
    }),
    applyDimensionOutOfSync: PropTypes.shape({
        showBanner: PropTypes.bool,
        actionParams: PropTypes.shape({
            widgetId: PropTypes.string,
            target: PropTypes.string,
            filterId: PropTypes.string
        })
    }),
    filterData: PropTypes.shape({
        id: PropTypes.string.isRequired,
        label: PropTypes.string,
        disabled: PropTypes.bool,
        layout: PropTypes.shape({
            variant: PropTypes.string.isRequired,
            icon: PropTypes.string,
            selectionMode: PropTypes.string,
            direction: PropTypes.oneOf(['horizontal', 'vertical']),
            maxHeight: PropTypes.oneOfType([PropTypes.number, PropTypes.string])
        }),
        data: PropTypes.object
    }),
    selections: PropTypes.array,
    onSelectionChange: PropTypes.func,
    loading: PropTypes.bool,
    missingParameters: PropTypes.bool,
    selectableItems: PropTypes.array,
    onSelectableItemsChange: PropTypes.func,
    fetchError: PropTypes.bool,
    syncCurrentTime: PropTypes.bool,
    timelineRangeEnabled: PropTypes.bool,
    currentTime: PropTypes.string,
    showItemToolbar: PropTypes.bool,
    onToggleDisabled: PropTypes.func,
    locale: PropTypes.string,
    onZoomToFilterExtent: PropTypes.func,
    widgets: PropTypes.array
};
FilterView.defaultProps = {};

// Export unwrapped component for testing
export { FilterView };

export default compose(
    filterWidgetEnhancer
)(FilterView);
