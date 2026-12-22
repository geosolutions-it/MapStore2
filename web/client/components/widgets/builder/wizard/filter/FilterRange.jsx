/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import moment from 'moment';
import isNil from 'lodash/isNil';
import omit from 'lodash/omit';
import { FormGroup } from 'react-bootstrap';
import Slider from '../../../../misc/Slider';
import IntlNumberFormControl from '../../../../I18N/IntlNumberFormControl';
import FilterRangeDatePicker from './FilterRangeDatePicker';
import Message from '../../../../I18N/Message';
import FlexBox from '../../../../layout/FlexBox';
import { getDisplayDateFormats, formatDateValue, formatNumberValue } from '../../../../../utils/AttributeFormatUtils';
import {
    RANGE_ENDS,
    RANGE_VARIANTS,
    isRangeDateType,
    getRangeStops,
    getRangeStepUnit,
    getRangeLimits,
    toRangeDate,
    getRangeSelection,
    toRangeSelections
} from '../../../../../utils/FilterRangeUtils';
import { getSliderTickStyle } from './FilterSlider';
import './FilterRange.less';

const toNumber = (value, isDate) => (isDate ? moment.utc(value).valueOf() : Number(value));

const nearestIndex = (stops, value, isDate) => {
    if (isNil(value) || !stops.length) {
        return null;
    }
    const target = toNumber(value, isDate);
    return stops.reduce((best, stop, index) =>
        Math.abs(toNumber(stop, isDate) - target) < Math.abs(toNumber(stops[best], isDate) - target) ? index : best, 0);
};

const NumberField = ({ value, placeholder, step, min, max, required, onCommit, disabled }) => {
    const toDraft = (v) => (isNil(v) ? '' : String(v));
    const [draft, setDraft] = useState(toDraft(value));
    const [lastValue, setLastValue] = useState(value);
    // A new value from outside replaces what the user was typing.
    if (value !== lastValue) {
        setLastValue(value);
        setDraft(toDraft(value));
    }
    const isEmpty = draft === '';
    // The field is marked while it holds a value that is not accepted: empty when required, or outside the limits.
    const isOutside = !isEmpty && ((!isNil(min) && Number(draft) < min) || (!isNil(max) && Number(draft) > max));
    const commit = () => {
        // A value that is not accepted is dropped, and the field shows the one it had.
        if ((isEmpty && required) || isOutside || isNaN(Number(draft))) {
            setDraft(toDraft(value));
            return;
        }
        onCommit(isEmpty ? null : Number(draft));
    };
    return (
        <FormGroup className="ms-filter-range-input" validationState={(required && isEmpty) || isOutside ? 'error' : null}>
            <IntlNumberFormControl
                // the step moves the value with the arrows; a typed value is kept as it is
                {...(step > 0 ? { step } : {})}
                {...(isNil(min) ? {} : { min })}
                {...(isNil(max) ? {} : { max })}
                value={draft}
                placeholder={placeholder}
                disabled={disabled}
                onChange={setDraft}
                onBlur={commit}
                onKeyDown={(e) => { if (e.key === 'Enter') { commit(); } }}
            />
        </FormGroup>
    );
};

const DateField = ({ value, placeholder, dateFormat, dateType, min, max, required, onCommit, disabled }) => {
    // The picker keeps its own text: a new key shows the value again after the field is emptied.
    const [restored, setRestored] = useState(0);
    // Text being typed, read from the input of the picker to mark a date that is not accepted.
    const [typed, setTyped] = useState(null);
    const isOutside = (date) => !!date && ((!isNil(min) && moment(date).isBefore(min)) || (!isNil(max) && moment(date).isAfter(max)));
    const parsed = typed ? moment.utc(typed, dateFormat, true) : null;
    // A time is typed without a date: it is read on the day the interval uses for the times.
    const typedDate = parsed?.isValid() && dateType === 'time' ? moment.utc(toRangeDate(`${parsed.format('HH:mm:ss')}Z`)) : parsed;
    const isMarked = typed !== null && ((required && typed === '') || (!!typedDate && typedDate.isValid() && isOutside(typedDate)));
    const restore = () => {
        setTyped(null);
        setRestored(restored + 1);
    };
    return (
        <FormGroup
            className="ms-filter-range-input"
            validationState={isMarked ? 'error' : null}
            onChange={(event) => setTyped(event.target.value ?? '')}
        >
            <FilterRangeDatePicker
                key={`${restored}-${isNil(value) ? 'empty' : value}`}
                type={dateType}
                format={dateFormat}
                value={value}
                placeholder={placeholder}
                disabled={disabled}
                min={min}
                max={max}
                onChange={(next) => {
                    // The calendar offers only the dates inside the limits, but a typed date can be outside them.
                    if (isOutside(next) || (!next && required)) {
                        restore();
                        return;
                    }
                    setTyped(null);
                    onCommit(next);
                }}
            />
        </FormGroup>
    );
};

const RangeField = ({ labelId, isDate, ...props }) => (
    <div className={`ms-filter-range-field${isDate ? ` ms-filter-range-field-${props.dateType}` : ''}`}>
        <span className="ms-filter-range-field-label"><Message msgId={labelId} /></span>
        {isDate ? <DateField {...omit(props, 'step')} /> : <NumberField {...omit(props, 'dateFormat', 'dateType')} />}
    </div>
);

/**
 * Selector of a continuous interval of the dynamic filter, with fields or a slider.
 * The fields apply the value as typed, and the step only moves it with the arrows of the field.
 * A field accepts only the values inside the limits set by the author, and not beyond the other end.
 * The slider moves on the steps between the bounds
 * and uses the tick options and the box of the selected value of the list slider, with ticks on the bounds.
 * A field without a value is empty, with the bound of its side as a hint. The slider without a selection says so and hides its handles,
 * as the slider of a list does: a click on the ticks, or Select All, starts the selection.
 */
const FilterRange = ({ filterData, bounds, selections = [], onSelectionChange = () => {}, locale, disabled }) => {
    const layout = filterData?.layout || {};
    const type = filterData?.data?.valueAttributeType;
    const isDate = isRangeDateType(type);
    const ends = layout.rangeEnds ?? RANGE_ENDS.BOTH;
    const { step } = layout;
    // Only the limits set by the author are enforced, and each of them can be left open.
    const limits = getRangeLimits(filterData);
    const unit = getRangeStepUnit(filterData);
    const force = layout.forceSelection === true;
    const stops = useMemo(
        () => getRangeStops({ type, min: bounds?.min, max: bounds?.max, step, stepUnit: unit }),
        [type, bounds?.min, bounds?.max, step, unit]
    );
    const last = stops.length - 1;
    // Without a format, dates follow the language of the user and numbers keep all their decimals.
    const attributeFormat = filterData?.data?.attributeFormats?.[filterData?.data?.valueAttribute];
    const dateType = type;
    const dateFormat = getDisplayDateFormats(attributeFormat, locale)[dateType];
    const showStart = ends !== RANGE_ENDS.MAX;
    const showEnd = ends !== RANGE_ENDS.MIN;
    const isSlider = layout.variant === RANGE_VARIANTS.SLIDER;
    const hasBounds = !isNil(bounds?.min) && !isNil(bounds?.max);
    const stored = getRangeSelection(selections) ?? { start: null, end: null };
    // Positions of the slider: an end that is not set stays on its bound.
    // The bound is shown, not saved: the filter has no condition on that side.
    const selection = hasBounds
        ? { start: showStart ? stored.start ?? bounds.min : null, end: showEnd ? stored.end ?? bounds.max : null }
        : stored;
    const formatValue = (value) => (isDate
        ? formatDateValue(value, dateType, { [dateType]: dateFormat })
        : formatNumberValue(value, attributeFormat));
    const emit = (start, end) => onSelectionChange(toRangeSelections(start, end));
    // A forced selection is always saved with all its ends: the ones still missing take the bounds.
    const isIncomplete = (showStart && isNil(stored.start)) || (showEnd && isNil(stored.end));
    useEffect(() => {
        if (force && hasBounds && isIncomplete && !disabled) {
            emit(selection.start, selection.end);
        }
    }, [force, hasBounds, isIncomplete, disabled, bounds?.min, bounds?.max, stored.start, stored.end, ends]);
    const isBefore = (a, b) => toNumber(a, isDate) < toNumber(b, isDate);
    // The start cannot pass the end, nor the end go before the start: each field is also limited by the other one.
    const lowest = (a, b) => (isNil(a) || (!isNil(b) && isBefore(b, a)) ? b : a);
    const highest = (a, b) => (isNil(a) || (!isNil(b) && isBefore(a, b)) ? b : a);
    const startLimits = { min: limits.min, max: lowest(limits.max, stored.end) };
    const endLimits = { min: highest(limits.min, stored.start), max: limits.max };
    // A field without a value is empty, and shows the bound of its side as a hint.
    const getHint = (bound) => (isNil(bound) ? undefined : String(formatValue(bound)));

    const lo = isNil(selection.start) ? 0 : nearestIndex(stops, selection.start, isDate);
    const hi = isNil(selection.end) ? last : nearestIndex(stops, selection.end, isDate);
    // A handle that did not move keeps what is saved: no limit, or a typed value between two steps.
    const fromIndex = (index, current, currentIndex) => (index === currentIndex ? current : stops[index]);
    const handleSlide = (values = []) => {
        const indexes = values.map(v => Math.round(Number(v)));
        emit(
            showStart ? fromIndex(indexes[0], stored.start, lo) : null,
            showEnd ? fromIndex(indexes[indexes.length - 1], stored.end, hi) : null
        );
    };
    const hasSelection = !isNil(stored.start) || !isNil(stored.end);
    // As in the slider of a list: a click on the ticks starts the selection from that value, or moves the nearest end.
    const handleTickClick = (event) => {
        const pips = event.target.closest?.('.noUi-pips');
        if (!pips || !event.currentTarget.contains(pips) || disabled) {
            return;
        }
        const { left, width } = pips.getBoundingClientRect();
        const index = Math.max(0, Math.min(last, Math.round(((event.clientX - left) / (width || 1)) * last)));
        if (!hasSelection) {
            emit(showStart ? stops[index] : null, showEnd ? stops[index] : null);
            return;
        }
        // The click moves the nearest end, and the end when it falls after it, so the start never passes the end.
        const movesStart = showStart && (!showEnd || (index <= hi && Math.abs(index - lo) <= Math.abs(index - hi)));
        emit(movesStart ? stops[index] : stored.start, movesStart ? stored.end : stops[index]);
    };
    const sliderStart = [...(showStart ? [lo] : []), ...(showEnd ? [hi] : [])];
    const connect = showStart && showEnd ? [false, true, false] : [!showStart, showStart];
    const showTicks = layout.showTicks !== false;
    const showSelectedValue = layout.showSelectedValue ?? layout.showValueLabel !== false;
    const tickIndexes = [0, last];
    const pips = {
        mode: 'values',
        values: tickIndexes,
        density: 100,
        format: { to: (index) => String(formatValue(stops[Math.round(index)])), from: Number }
    };
    const fieldProps = {
        isDate,
        dateFormat,
        dateType,
        step,
        required: force,
        disabled
    };

    return (
        <div className={`ms-filter-range${disabled ? ' ms-filter-range-disabled' : ''}`}>
            {isSlider && last < 1 && (
                <div className="ms-filter-range-empty"><Message msgId="widgets.filterWidget.rangeNoBounds" /></div>
            )}
            {isSlider && last > 0 && (
                <FormGroup className={`ms-filter-slider ms-filter-slider--range${hasSelection ? '' : ' ms-filter-slider--no-selection'}${showTicks ? ' ms-filter-slider--with-ticks' : ''}`}>
                    {showSelectedValue && (
                        <div className="ms-filter-slider-selected-value">
                            {hasSelection
                                ? [...(showStart ? [selection.start] : []), ...(showEnd ? [selection.end] : [])].map(formatValue).join(' - ')
                                : <Message msgId="widgets.filterWidget.sliderNotSelected" />}
                        </div>
                    )}
                    <div
                        className="mapstore-slider ms-filter-slider-control ms-filter-range-slider"
                        style={getSliderTickStyle({ showTicks, tickAngle: layout.tickAngle, layoutMaxHeight: layout.maxHeight })}
                        onClick={handleTickClick}
                    >
                        <Slider
                            // the slider draws its ticks once: a new key draws them again when their values or their format change
                            key={`${type}-${ends}-${stops.length}-${stops[0]}-${stops[last]}-${showTicks}-${formatValue(stops[0])}-${formatValue(stops[last])}`}
                            start={sliderStart}
                            connect={connect}
                            range={{ min: 0, max: last }}
                            step={1}
                            pips={showTicks ? pips : undefined}
                            disabled={disabled}
                            onChange={handleSlide}
                        />
                    </div>
                </FormGroup>
            )}
            {!isSlider && (
                <FlexBox className="ms-filter-range-fields" gap="sm" wrap>
                    {showStart && <RangeField
                        {...fieldProps}
                        labelId="widgets.filterWidget.rangeFrom"
                        {...startLimits}
                        value={stored.start}
                        placeholder={getHint(bounds?.min)}
                        onCommit={(start) => emit(start, stored.end)}
                    />}
                    {showEnd && <RangeField
                        {...fieldProps}
                        labelId={showStart ? 'widgets.filterWidget.rangeTo' : 'widgets.filterWidget.rangeUpTo'}
                        {...endLimits}
                        value={stored.end}
                        placeholder={getHint(bounds?.max)}
                        onCommit={(end) => emit(stored.start, end)}
                    />}
                </FlexBox>
            )}
        </div>
    );
};

FilterRange.propTypes = {
    filterData: PropTypes.object,
    bounds: PropTypes.object,
    selections: PropTypes.array,
    onSelectionChange: PropTypes.func,
    locale: PropTypes.string,
    disabled: PropTypes.bool
};

export default FilterRange;
