/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import { FormGroup } from 'react-bootstrap';
import Slider from '../../../../misc/Slider';
import Message from '../../../../I18N/Message';
import { RANGE_SELECTION_MODE } from '../../../../../utils/FilterRangeUtils';

const parseList = (value) => {
    if (Array.isArray(value)) {
        return value;
    }
    if (typeof value === 'string') {
        if (!value.trim()) {
            return [];
        }
        return value
            .split(',')
            .map(item => item.trim());
    }
    return [];
};

const getTickAngle = (value) => {
    if (value === undefined || value === null || value === '') {
        return -90;
    }
    const angle = Number(value);
    if (!Number.isFinite(angle)) {
        return -90;
    }
    return Math.max(-90, Math.min(90, angle));
};

/**
 * Returns the CSS variables that place the tick labels of a slider.
 * @param {object} options `{ showTicks, tickAngle, layoutMaxHeight }`
 * @returns {object|undefined} style of the slider control, `undefined` without ticks
 */
export const getSliderTickStyle = ({ showTicks, tickAngle, layoutMaxHeight }) => {
    const normalizedTickAngle = getTickAngle(tickAngle);
    const tickAnchor = normalizedTickAngle === 0
        ? { origin: 'center center', translateX: '-50%' }
        : normalizedTickAngle === 90
            ? { origin: 'left center', translateX: '5px', translateY: '-5px' }
            : normalizedTickAngle === -90
                ? { origin: 'right center', translateX: 'calc(-100% - 5px)', translateY: '-5px' }
                : normalizedTickAngle < 0
                    ? { origin: 'right center', translateX: '-100%' }
                    : { origin: 'left center', translateX: '0%' };
    const sliderControlHeight = typeof layoutMaxHeight === 'number' ? `${layoutMaxHeight}px` : layoutMaxHeight;
    const sliderStyle = showTicks
        ? {
            '--ms-filter-slider-tick-angle': `${normalizedTickAngle}deg`,
            '--ms-filter-slider-tick-origin': tickAnchor.origin,
            '--ms-filter-slider-tick-translate-x': tickAnchor.translateX,
            '--ms-filter-slider-tick-translate-y': tickAnchor.translateY ?? '-50%',
            ...(sliderControlHeight ? { '--ms-filter-slider-control-height': sliderControlHeight } : {})
        }
        : undefined;
    return sliderStyle;
};

const ORIGINAL_LEFT_KEY = 'msOriginalLeft';
const ORIGINAL_WIDTH_KEY = 'msOriginalWidth';

/**
 * Align noUiSlider tick markers to the physical pixel grid so fractional display
 * scaling does not make individual dashes render with different widths.
 */
const snapMarkersToPixelGrid = (container) => {
    const pips = container.querySelector('.noUi-pips');
    if (!pips) {
        return;
    }
    const scale = pips.getBoundingClientRect().width / pips.offsetWidth;
    if (!(scale > 0)) {
        return;
    }
    const pixelRatio = window.devicePixelRatio || 1;
    const deviceScale = scale * pixelRatio;
    const markers = Array.from(container.querySelectorAll('.noUi-marker'));
    markers.forEach((marker) => {
        if (marker.dataset[ORIGINAL_LEFT_KEY] === undefined) {
            marker.dataset[ORIGINAL_LEFT_KEY] = marker.style.left;
        }
        if (marker.dataset[ORIGINAL_WIDTH_KEY] === undefined) {
            marker.dataset[ORIGINAL_WIDTH_KEY] = marker.style.width;
        }
        marker.style.left = marker.dataset[ORIGINAL_LEFT_KEY];
        marker.style.width = marker.dataset[ORIGINAL_WIDTH_KEY];
    });
    const resolved = markers.map((marker) => {
        const style = window.getComputedStyle(marker);
        return { left: parseFloat(style.left), width: parseFloat(style.width) };
    });
    markers.forEach((marker, index) => {
        const { left, width } = resolved[index];
        if (Number.isFinite(left)) {
            marker.style.left = `${left}px`;
        }
        if (Number.isFinite(width) && width > 0) {
            marker.style.width = `${Math.max(1, Math.round(width * deviceScale)) / deviceScale}px`;
        }
    });
    for (let pass = 0; pass < 3; pass++) {
        const errors = markers.map((marker) => {
            const { left } = marker.getBoundingClientRect();
            return Math.round(left * pixelRatio) / pixelRatio - left;
        });
        let corrected = false;
        markers.forEach((marker, index) => {
            const current = parseFloat(marker.style.left);
            if (!Number.isFinite(current) || Math.abs(errors[index]) <= 0.01) {
                return;
            }
            marker.style.left = `${current + errors[index] / scale}px`;
            corrected = true;
        });
        if (!corrected) {
            break;
        }
    }
};

/**
 * Slider over the items of a list filter.
 * It selects one item, or with the range selection mode all the items between two handles.
 */
const FilterSlider = ({
    items = [],
    selectionMode,
    selectedValues = [],
    onSelectionChange = () => {},
    layoutMaxHeight,
    showSelectedValue = false,
    showTicks = false,
    tickValues = [],
    tickLabels = [],
    tickAngle
}) => {
    const normalizedItems = useMemo(() => items.filter(item => item && item.id !== undefined && item.id !== null), [items]);
    const normalizedSelectedValues = Array.isArray(selectedValues) ? selectedValues : [selectedValues];
    const requestedTickValues = useMemo(() => parseList(tickValues), [tickValues]);
    const itemMatchIndex = normalizedItems.findIndex(item => String(item.id) === String(normalizedSelectedValues[0]));
    const hasSingleSelection = normalizedSelectedValues.length > 0
        && normalizedSelectedValues[0] !== undefined
        && normalizedSelectedValues[0] !== null
        && itemMatchIndex >= 0;
    const isRangeSelection = selectionMode === RANGE_SELECTION_MODE;
    const lastIndex = Math.max(0, normalizedItems.length - 1);
    const selectedIndexes = normalizedItems
        .map((item, index) => (normalizedSelectedValues.some(value => String(value) === String(item.id)) ? index : -1))
        .filter(index => index >= 0);
    const hasExplicitSelection = isRangeSelection ? selectedIndexes.length > 0 : hasSingleSelection;
    const rangeStartIndex = hasExplicitSelection ? selectedIndexes[0] : 0;
    const rangeEndIndex = hasExplicitSelection ? selectedIndexes[selectedIndexes.length - 1] : lastIndex;
    const sliderStartIndex = hasSingleSelection ? itemMatchIndex : 0;
    const toLabel = (index) => String(normalizedItems[index]?.label ?? '');
    const selectedDisplayValue = isRangeSelection
        ? [toLabel(rangeStartIndex), toLabel(rangeEndIndex)].filter((label, index, labels) => index === 0 || label !== labels[0]).join(' - ')
        : toLabel(itemMatchIndex);
    const selectRange = (from, to) => onSelectionChange(
        normalizedItems.slice(Math.min(from, to), Math.max(from, to) + 1).map(item => item.id)
    );

    const tickEntries = useMemo(() => {
        const labels = parseList(tickLabels);
        if (!requestedTickValues.length) {
            return normalizedItems.map((item, index) => ({
                index,
                label: item.label ?? item.id
            }));
        }
        return normalizedItems.map((item, index) => {
            const tickIndex = requestedTickValues.findIndex(value => String(item.id) === String(value));
            return {
                index,
                label: tickIndex >= 0
                    ? labels[tickIndex] ?? (item.label ?? item.id)
                    : ''
            };
        });
    }, [normalizedItems, requestedTickValues, tickLabels]);

    const pipValues = useMemo(() => {
        return tickEntries.map(entry => entry.index);
    }, [tickEntries]);

    const pipFormat = useMemo(() => ({
        to: (value) => {
            const index = Math.round(Number(value));
            const tickEntry = tickEntries.find(entry => entry.index === index);
            return tickEntry ? tickEntry.label : '';
        },
        from: (value) => value
    }), [tickEntries]);
    const sliderKey = useMemo(() => JSON.stringify({
        items: normalizedItems.map(({ id, label }) => [id, label ?? '']),
        tickValues: requestedTickValues,
        tickLabels: parseList(tickLabels),
        showTicks,
        isRangeSelection
    }), [normalizedItems, requestedTickValues, tickLabels, showTicks, isRangeSelection]);

    const sliderRef = useRef();

    useEffect(() => {
        const container = sliderRef.current;
        if (!showTicks || !container) {
            return () => {};
        }
        const snap = () => snapMarkersToPixelGrid(container);
        snap();
        if (typeof ResizeObserver === 'undefined') {
            return () => {};
        }
        const observer = new ResizeObserver(snap);
        observer.observe(container);
        return () => observer.disconnect();
    }, [showTicks, sliderKey]);

    if (normalizedItems.length === 0) {
        return null;
    }

    const noSelectionClass = !hasExplicitSelection ? ' ms-filter-slider--no-selection' : '';
    const rangeClass = isRangeSelection ? ' ms-filter-slider--range' : '';
    const showTicksClass = showTicks ? ' ms-filter-slider--with-ticks' : '';
    const sliderStyle = getSliderTickStyle({ showTicks, tickAngle, layoutMaxHeight });
    // In slider layout, layoutMaxHeight is intentionally treated as height.
    const containerStyle = layoutMaxHeight ? {
        height: layoutMaxHeight,
        maxHeight: layoutMaxHeight,
        overflowY: 'hidden'
    } : undefined;
    const handleTickClick = (event) => {
        const pipsElement = event.target.closest?.('.noUi-pips');
        if (!pipsElement || !event.currentTarget.contains(pipsElement)) {
            return;
        }
        const markers = Array.from(event.currentTarget.querySelectorAll('.noUi-marker'));
        const nearestMarker = markers.reduce((nearest, marker, index) => {
            const { left, width } = marker.getBoundingClientRect();
            const distance = Math.abs(event.clientX - (left + width / 2));
            return !nearest || distance < nearest.distance
                ? { index, distance }
                : nearest;
        }, null);
        const nextItem = normalizedItems[nearestMarker?.index];
        if (!nextItem) {
            return;
        }
        if (isRangeSelection && hasExplicitSelection) {
            // The click moves the nearest end of the range.
            const index = nearestMarker.index;
            const movesStart = Math.abs(index - rangeStartIndex) <= Math.abs(index - rangeEndIndex);
            selectRange(movesStart ? index : rangeStartIndex, movesStart ? rangeEndIndex : index);
            return;
        }
        onSelectionChange([nextItem.id]);
    };

    return (
        <FormGroup className={`ms-filter-slider${noSelectionClass}${showTicksClass}${rangeClass}`}>
            <div className="ms-filter-slider-items" style={containerStyle}>
                {showSelectedValue && (
                    <div className="ms-filter-slider-selected-value">
                        {hasExplicitSelection
                            ? selectedDisplayValue
                            : <Message msgId="widgets.filterWidget.sliderNotSelected" />}
                    </div>
                )}
                <div className="mapstore-slider ms-filter-slider-control" style={sliderStyle} ref={sliderRef} onClick={handleTickClick}>
                    <Slider
                        key={sliderKey}
                        start={isRangeSelection ? [rangeStartIndex, rangeEndIndex] : [sliderStartIndex]}
                        connect={isRangeSelection ? [false, true, false] : undefined}
                        range={{
                            min: 0,
                            max: lastIndex
                        }}
                        step={1}
                        pips={showTicks ? {
                            mode: 'values',
                            values: pipValues,
                            density: 100,
                            format: pipFormat
                        } : undefined}
                        onChange={(values) => {
                            if (isRangeSelection) {
                                selectRange(Math.round(Number(values?.[0])), Math.round(Number(values?.[1])));
                                return;
                            }
                            const index = Math.round(Number(values?.[0]));
                            const nextItem = normalizedItems[index];
                            if (nextItem) {
                                onSelectionChange([nextItem.id]);
                            }
                        }}
                    />
                </div>
            </div>
        </FormGroup>
    );
};

FilterSlider.propTypes = {
    selectionMode: PropTypes.string,
    items: PropTypes.arrayOf(PropTypes.shape({
        id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
        label: PropTypes.string.isRequired,
        disabled: PropTypes.bool
    })),
    selectedValues: PropTypes.arrayOf(
        PropTypes.oneOfType([PropTypes.string, PropTypes.number])
    ),
    onSelectionChange: PropTypes.func,
    layoutMaxHeight: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    showSelectedValue: PropTypes.bool,
    showTicks: PropTypes.bool,
    tickValues: PropTypes.oneOfType([PropTypes.array, PropTypes.string]),
    tickLabels: PropTypes.oneOfType([PropTypes.array, PropTypes.string]),
    tickAngle: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    valueAttributeType: PropTypes.string,
    labelAttributeType: PropTypes.string
};

export default FilterSlider;
