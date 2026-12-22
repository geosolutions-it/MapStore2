/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import moment from 'moment';
import isNil from 'lodash/isNil';
import { isDateType, isNumberType } from './AttributeFormatUtils';

const RANGE_DATA_SOURCE = 'userDefined';
export const RANGE_USER_DEFINED_TYPE = 'continuousInterval';
export const RANGE_SELECTION_MODE = 'range';
export const RANGE_BOUNDS_MANUAL = 'manual';

export const RANGE_VARIANTS = {
    FIELDS: 'fields',
    SLIDER: 'slider'
};

export const RANGE_ENDS = {
    BOTH: 'both',
    MIN: 'min',
    MAX: 'max'
};

export const RANGE_STEP_UNITS = {
    SECOND: 'second',
    MINUTE: 'minute',
    HOUR: 'hour',
    DAY: 'day',
    MONTH: 'month',
    YEAR: 'year'
};
// Keeps the slider usable when a small step meets a large interval.
const MAX_STOPS = 2000;
// Number of positions of a number slider when the author sets no step.
const DEFAULT_STOPS = 100;
// Units of a day or more, and units shorter than a day.
const DATE_STEP_UNITS = [RANGE_STEP_UNITS.DAY, RANGE_STEP_UNITS.MONTH, RANGE_STEP_UNITS.YEAR];
const TIME_STEP_UNITS = [RANGE_STEP_UNITS.SECOND, RANGE_STEP_UNITS.MINUTE, RANGE_STEP_UNITS.HOUR];
const TIME_TYPE = 'time';
const DATE_TIME_TYPE = 'date-time';
// A time without a date is handled as a time of this day, as the services return it.
const TIME_DAY = '1970-01-01';

/**
 * Checks if a filter is a continuous interval: the author defines its minimum and maximum
 * in `data.range`, and the user selects any range between two ends.
 * @param {object} filter filter configuration
 * @returns {boolean}
 */
export const isRangeFilter = (filter) => filter?.data?.dataSource === RANGE_DATA_SOURCE
    && filter?.data?.userDefinedType === RANGE_USER_DEFINED_TYPE;

/**
 * Returns the step units of the slider for an attribute type:
 * days or more for a date, less than a day for a time, all of them for a date with time.
 * @param {string} type type of the attribute
 * @returns {string[]} units, from `RANGE_STEP_UNITS`
 */
export const getRangeStepUnits = (type) => {
    if (type === TIME_TYPE) {
        return TIME_STEP_UNITS;
    }
    return type === DATE_TIME_TYPE ? [...TIME_STEP_UNITS, ...DATE_STEP_UNITS] : DATE_STEP_UNITS;
};

/**
 * Returns the unit of the step of a date slider, from the layout: the one of the author when the type of the attribute allows it,
 * otherwise an hour for a time and a day for the other dates.
 * @param {object} filter filter configuration
 * @returns {string} one of `RANGE_STEP_UNITS`
 */
export const getRangeStepUnit = (filter) => {
    const type = filter?.data?.valueAttributeType;
    const unit = filter?.layout?.stepUnit;
    if (getRangeStepUnits(type).includes(unit)) {
        return unit;
    }
    return type === TIME_TYPE ? RANGE_STEP_UNITS.HOUR : RANGE_STEP_UNITS.DAY;
};

/**
 * Returns the unit an end of a date interval covers as a whole.
 * The slider selects steps. A field selects what it shows: a day for a date, an instant for a date with time or a time.
 * @param {object} filter filter configuration
 * @returns {string} one of `RANGE_STEP_UNITS`
 */
export const getRangePrecision = (filter) => {
    if (filter?.layout?.variant === RANGE_VARIANTS.SLIDER) {
        return getRangeStepUnit(filter);
    }
    return [TIME_TYPE, DATE_TIME_TYPE].includes(filter?.data?.valueAttributeType) ? RANGE_STEP_UNITS.SECOND : RANGE_STEP_UNITS.DAY;
};

/**
 * Converts a date value returned by a service to the ISO form used by the interval:
 * a date without time (`2024-01-31Z`) becomes its first instant, a time (`10:30:00Z`) a time of the first day.
 * @param {string} value value of a date, date with time or time attribute
 * @returns {string|null} ISO date in UTC, or the value itself when it is not a date
 */
export const toRangeDate = (value) => {
    if (isNil(value) || value === '') {
        return null;
    }
    const text = String(value);
    const normalized = /^\d{4}-\d{2}-\d{2}Z?$/.test(text)
        ? `${text.slice(0, 10)}T00:00:00Z`
        : (/^\d{2}:\d{2}/.test(text) ? `${TIME_DAY}T${text}` : text);
    const date = moment.utc(normalized);
    return date.isValid() ? date.toISOString() : value;
};

/**
 * Checks if a list filter selects all the items between two of them.
 * @param {object} filter filter configuration
 * @returns {boolean}
 */
export const isListRangeFilter = (filter) => !isRangeFilter(filter) && filter?.layout?.selectionMode === RANGE_SELECTION_MODE;
/**
 * Returns the limits the author set for a continuous interval. A side without a limit is `null`.
 * The limits read from the layer are not returned: they are only the initial values of the filter.
 * @param {object} filter filter configuration
 * @returns {object} `{ min, max }`
 */
export const getRangeLimits = (filter) => {
    const range = filter?.data?.range;
    const isManual = range?.bounds === RANGE_BOUNDS_MANUAL;
    return { min: isManual ? range.min ?? null : null, max: isManual ? range.max ?? null : null };
};

/**
 * Checks if a continuous interval always has a start and an end:
 * it shows both ends and its selection is forced, so the user cannot leave one of them empty.
 * A layer dimension takes only an interval like this.
 * @param {object} filter filter configuration
 * @returns {boolean}
 */
export const isClosedRangeFilter = (filter) => isRangeFilter(filter)
    && (filter?.layout?.rangeEnds ?? RANGE_ENDS.BOTH) === RANGE_ENDS.BOTH
    && filter?.layout?.forceSelection === true;

export const isRangeDateType = isDateType;
export const isRangeAttributeType = (type) => isNumberType(type) || isDateType(type);

/**
 * Returns the bounds of an interval when they can be used: a minimum that is not after the maximum.
 * Bounds in the wrong order give no bounds. It happens with a date before the year 1,
 * which a service sorts first but returns without its era, so it reads as a later date.
 * @param {object} bounds `{ min, max }`
 * @param {string} type type of the attribute
 * @returns {object} `{ min, max }`, both `null` when the bounds are in the wrong order
 */
export const getValidRangeBounds = ({ min = null, max = null } = {}, type) => {
    if (isNil(min) || isNil(max)) {
        return { min, max };
    }
    const toComparable = (value) => (isRangeDateType(type) ? moment.utc(value).valueOf() : Number(value));
    return toComparable(min) <= toComparable(max) ? { min, max } : { min: null, max: null };
};

/**
 * Builds the selections of the whole interval, from one bound to the other.
 * @param {object} bounds `{ min, max }`
 * @returns {array} selections; empty when the bounds are not known
 */
export const getFullRangeSelections = (bounds) =>
    (isNil(bounds?.min) || isNil(bounds?.max) ? [] : [{ start: bounds.min, end: bounds.max }]);

/**
 * Checks if the limits the author set for a continuous interval can be used: the minimum is not after the maximum.
 * @param {object} filter filter configuration
 * @returns {boolean}
 */
export const hasValidRangeLimits = (filter) => {
    const { min, max } = getRangeLimits(filter);
    return isNil(min) || isNil(max) || getValidRangeBounds({ min, max }, filter?.data?.valueAttributeType).min !== null;
};

/**
 * Returns the interval selected in a filter, or `null` when nothing is selected.
 * @param {array} selections selections of the filter
 * @returns {object|null} `{ start, end }`, where a `null` end means no limit on that side
 */
export const getRangeSelection = (selections = []) => {
    const selection = selections?.[0];
    if (!selection || typeof selection !== 'object') {
        return null;
    }
    const { start = null, end = null } = selection;
    return isNil(start) && isNil(end) ? null : { start, end };
};

/**
 * Builds the selections of a filter from an interval, so an empty interval clears the selection.
 * @param {*} start start of the interval, `null` for no limit
 * @param {*} end end of the interval, `null` for no limit
 * @returns {array} selections
 */
export const toRangeSelections = (start, end) =>
    isNil(start) && isNil(end) ? [] : [{ start: start ?? null, end: end ?? null }];

/**
 * Rounds a date down to the start of its step unit, in UTC.
 * @param {string} value ISO date
 * @param {string} unit one of `RANGE_STEP_UNITS`
 * @returns {string} ISO date
 */
export const startOfStep = (value, unit = RANGE_STEP_UNITS.DAY) => moment.utc(value).startOf(unit).toISOString();

/**
 * Returns the start of the step that follows the one of a date, in UTC.
 * @param {string} value ISO date
 * @param {string} unit one of `RANGE_STEP_UNITS`
 * @returns {string} ISO date
 */
export const nextStep = (value, unit = RANGE_STEP_UNITS.DAY) => moment.utc(value).startOf(unit).add(1, unit).toISOString();

/**
 * Rounds a step up to 1, 2 or 5 times a power of ten.
 * @param {number} step raw step
 * @returns {number} rounded step
 */
export const roundStep = (step) => {
    if (!(step > 0)) {
        return 1;
    }
    const magnitude = Math.pow(10, Math.floor(Math.log10(step)));
    const factor = [1, 2, 5, 10].find(candidate => candidate * magnitude >= step * (1 - 1e-9));
    return Number((factor * magnitude).toPrecision(12));
};

/**
 * Returns the step a number slider uses between the bounds.
 * Without a step from the author it gives about a hundred positions.
 * A step that needs too many positions is replaced by a larger rounded one.
 * @param {object} options `{ min, max, step }`
 * @returns {number} the step in use
 */
export const getRangeNumberStep = ({ min, max, step } = {}) => {
    const size = Number(max) - Number(min);
    if (!(size > 0)) {
        return step > 0 ? step : 1;
    }
    if (step > 0 && size / step < MAX_STOPS) {
        return step;
    }
    return roundStep(size / (step > 0 ? MAX_STOPS - 1 : DEFAULT_STOPS));
};

/**
 * Returns the values a range slider can take between the bounds.
 * Dates move by the step unit. Numbers stop on the bounds and on the multiples of the step between them.
 * @param {object} options `{ type, min, max, step, stepUnit }`
 * @returns {array} ordered values; empty when the bounds are not valid
 */
export const getRangeStops = ({ type, min, max, step, stepUnit } = {}) => {
    if (isNil(min) || isNil(max)) {
        return [];
    }
    if (isRangeDateType(type)) {
        const first = moment.utc(startOfStep(min, stepUnit));
        const last = moment.utc(max);
        if (!first.isValid() || !last.isValid() || first.isAfter(last)) {
            return [];
        }
        // Too many steps for a slider: move by several units at a time, keeping the last step that holds the maximum.
        const unitsPerStop = Math.ceil((last.diff(first, stepUnit) + 1) / MAX_STOPS);
        const lastStop = startOfStep(max, stepUnit);
        const stops = [];
        for (const current = first; !current.isAfter(last); current.add(unitsPerStop, stepUnit)) {
            stops.push(current.toISOString());
        }
        if (stops[stops.length - 1] !== lastStop) {
            stops.push(lastStop);
        }
        return stops;
    }
    const minValue = Number(min);
    const maxValue = Number(max);
    if (isNaN(minValue) || isNaN(maxValue) || minValue > maxValue) {
        return [];
    }
    const actualStep = getRangeNumberStep({ min: minValue, max: maxValue, step });
    const stops = [minValue];
    for (let i = Math.floor(minValue / actualStep) + 1; i * actualStep < maxValue; i++) {
        stops.push(Number((i * actualStep).toPrecision(12)));
    }
    if (maxValue > minValue) {
        stops.push(maxValue);
    }
    return stops;
};

// The limits of the author are set with a field, so they cover what a field shows.
const getLimitUnit = (filter) => getRangePrecision({ data: filter?.data });

/**
 * Builds the CQL condition of an interval filter.
 * Each end the user set gives a condition, and an empty end gives none: the interval is open on that side.
 * The limits of the author are always part of the condition, so no value outside them can be selected.
 * For dates the end is exclusive and covers its whole unit: the step of the slider, or what a field shows.
 * @param {object} filter filter configuration
 * @param {array} selections selections of the filter
 * @returns {string|null} CQL condition, or `null` when nothing is selected
 */
export const getRangeCQL = (filter, selections) => {
    const selection = getRangeSelection(selections);
    const { valueAttribute, valueAttributeType } = filter?.data || {};
    if (!selection || !valueAttribute) {
        return null;
    }
    const attribute = `"${String(valueAttribute).replace(/"/g, '""')}"`;
    const limits = getRangeLimits(filter);
    const isDate = isRangeDateType(valueAttributeType);
    const unit = getRangePrecision(filter);
    const limitUnit = getLimitUnit(filter);
    const from = (value, valueUnit) => (isDate ? `${attribute} >= '${startOfStep(value, valueUnit)}'` : `${attribute} >= ${Number(value)}`);
    const upTo = (value, valueUnit) => (isDate ? `${attribute} < '${nextStep(value, valueUnit)}'` : `${attribute} <= ${Number(value)}`);
    return [
        !isNil(selection.start) && from(selection.start, unit),
        !isNil(selection.end) && upTo(selection.end, unit),
        !isNil(limits.min) && from(limits.min, limitUnit),
        !isNil(limits.max) && upTo(limits.max, limitUnit)
    ].filter(Boolean).join(' AND ');
};

/**
 * Builds the value an interval filter applies to a layer dimension, e.g. the WMS `TIME` parameter.
 * A dimension does not take an open interval, so the value exists only for a closed interval with both ends.
 * Dates give `start/end` with both ends included: the end is the last instant of its step.
 * The value never goes beyond the limits of the author.
 * @param {object} filter filter configuration
 * @param {array} selections selections of the filter
 * @returns {string|null} the dimension value, or `null` when nothing can be applied
 */
export const getRangeDimensionValue = (filter, selections) => {
    const selection = isClosedRangeFilter(filter) ? getRangeSelection(selections) : null;
    if (!selection || isNil(selection.start) || isNil(selection.end)) {
        return null;
    }
    const limits = getRangeLimits(filter);
    if (isRangeDateType(filter?.data?.valueAttributeType)) {
        const unit = getRangePrecision(filter);
        const limitUnit = getLimitUnit(filter);
        const starts = [startOfStep(selection.start, unit), ...(isNil(limits.min) ? [] : [startOfStep(limits.min, limitUnit)])];
        const ends = [selection.end, ...(isNil(limits.max) ? [] : [limits.max])]
            .map((value, index) => moment.utc(value).endOf(index === 0 ? unit : limitUnit).toISOString());
        // ISO dates in UTC sort as text
        return `${starts.sort().pop()}/${ends.sort()[0]}`;
    }
    const start = isNil(limits.min) ? Number(selection.start) : Math.max(Number(selection.start), Number(limits.min));
    const end = isNil(limits.max) ? Number(selection.end) : Math.min(Number(selection.end), Number(limits.max));
    return `${start}/${end}`;
};

/**
 * Returns the value a filter applies to a dimension.
 * A free interval and a range of list items give `start/end`, the other filters give the selected value.
 * @param {object} filter filter configuration
 * @param {array} selections selections of the filter
 * @returns {string|number|null} the dimension value, or `null` when nothing is selected
 */
export const getFilterDimensionValue = (filter, selections = []) => {
    if (isRangeFilter(filter)) {
        return getRangeDimensionValue(filter, selections);
    }
    const values = (selections || []).map(selection => selection?.value ?? selection);
    if (isListRangeFilter(filter) && values.length > 1) {
        return `${values[0]}/${values[values.length - 1]}`;
    }
    return values[0] ?? null;
};
