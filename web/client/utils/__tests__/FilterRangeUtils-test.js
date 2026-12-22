/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import {
    RANGE_STEP_UNITS,
    getRangeStops,
    getRangeCQL,
    getRangeDimensionValue,
    getRangeSelection,
    toRangeSelections,
    isRangeAttributeType,
    isRangeFilter,
    isListRangeFilter,
    roundStep,
    getRangeNumberStep,
    getRangeStepUnit,
    getRangeStepUnits,
    getRangePrecision,
    toRangeDate,
    getValidRangeBounds,
    hasValidRangeLimits,
    getFullRangeSelections,
    getFilterDimensionValue
} from '../FilterRangeUtils';

const dateFilter = (stepUnit = RANGE_STEP_UNITS.MONTH) => ({
    id: 'f1',
    data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'day', valueAttributeType: 'date' },
    // the step counts for the slider; the fields use what they show
    layout: { variant: 'slider', stepUnit }
});
const numberFilter = (layout = {}) => ({
    id: 'f2',
    data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'pm10', valueAttributeType: 'number' },
    layout
});

describe('FilterRangeUtils', () => {
    it('getRangeStops moves dates by the step unit', () => {
        expect(getRangeStops({ type: 'date', min: '2025-01-15Z', max: '2025-04-02Z', stepUnit: RANGE_STEP_UNITS.MONTH })).toEqual([
            '2025-01-01T00:00:00.000Z',
            '2025-02-01T00:00:00.000Z',
            '2025-03-01T00:00:00.000Z',
            '2025-04-01T00:00:00.000Z'
        ]);
        expect(getRangeStops({ type: 'date-time', min: '2020-06-01T10:00:00Z', max: '2022-01-01T00:00:00Z', stepUnit: RANGE_STEP_UNITS.YEAR })).toEqual([
            '2020-01-01T00:00:00.000Z',
            '2021-01-01T00:00:00.000Z',
            '2022-01-01T00:00:00.000Z'
        ]);
    });
    it('getRangeStops moves numbers by the step and keeps the maximum', () => {
        expect(getRangeStops({ type: 'number', min: 0, max: 2, step: 0.5 })).toEqual([0, 0.5, 1, 1.5, 2]);
        expect(getRangeStops({ type: 'int', min: 0, max: 10, step: 4 })).toEqual([0, 4, 8, 10]);
    });
    it('getRangeStops returns no stops for invalid bounds', () => {
        expect(getRangeStops({ type: 'number', min: 5, max: 1, step: 1 })).toEqual([]);
        expect(getRangeStops({ type: 'date', min: null, max: '2025-01-01Z', stepUnit: RANGE_STEP_UNITS.DAY })).toEqual([]);
    });
    it('getRangeStops spaces date stops when there are too many steps, keeping the maximum', () => {
        const stops = getRangeStops({ type: 'date', min: '1583-01-01Z', max: '2013-06-30Z', stepUnit: RANGE_STEP_UNITS.DAY });
        // 157,236 days in at most 2000 stops: one stop every 79 days, plus the last day.
        expect(stops.length).toBe(1992);
        expect(stops[1]).toBe('1583-03-21T00:00:00.000Z');
        expect(stops[0]).toBe('1583-01-01T00:00:00.000Z');
        expect(stops[stops.length - 1]).toBe('2013-06-30T00:00:00.000Z');
    });
    it('getRangeStops replaces a step that needs too many stops with a rounded one', () => {
        const stops = getRangeStops({ type: 'number', min: 0, max: 1000000, step: 1 });
        expect(stops.length).toBe(1001);
        expect(stops.slice(0, 3)).toEqual([0, 1000, 2000]);
        expect(stops[stops.length - 1]).toBe(1000000);
    });
    it('getRangeStops stops on the bounds and on the multiples of the step', () => {
        expect(getRangeStops({ type: 'number', min: 453588, max: 2100000, step: 500000 }))
            .toEqual([453588, 500000, 1000000, 1500000, 2000000, 2100000]);
        expect(getRangeStops({ type: 'number', min: 5, max: 5, step: 1 })).toEqual([5]);
    });
    it('getRangeStops gives about a hundred rounded stops without a step', () => {
        const stops = getRangeStops({ type: 'number', min: 0.466, max: 0.509 });
        expect(stops.length).toBe(87);
        expect(stops.slice(0, 3)).toEqual([0.466, 0.4665, 0.467]);
        expect(stops[stops.length - 1]).toBe(0.509);
    });
    it('roundStep rounds up to 1, 2 or 5 times a power of ten', () => {
        expect([0.00043, 0.002, 3, 7, 14660.55, 100].map(roundStep)).toEqual([0.0005, 0.002, 5, 10, 20000, 100]);
        expect([0, -1, undefined].map(roundStep)).toEqual([1, 1, 1]);
    });
    it('getRangeNumberStep keeps the step of the author when it fits', () => {
        expect(getRangeNumberStep({ min: 0, max: 100, step: 0.25 })).toBe(0.25);
        expect(getRangeNumberStep({ min: 0, max: 100 })).toBe(1);
        expect(getRangeNumberStep({ min: 453588, max: 29760021 })).toBe(500000);
        expect(getRangeNumberStep({ min: 453588, max: 29760021, step: 1 })).toBe(20000);
        expect(getRangeNumberStep({ min: 3, max: 3 })).toBe(1);
    });
    it('getRangeCQL includes the whole last step for dates', () => {
        const selections = [{ start: '2025-01-01T00:00:00.000Z', end: '2025-03-01T00:00:00.000Z' }];
        expect(getRangeCQL(dateFilter(), selections)).toBe(`"day" >= '2025-01-01T00:00:00.000Z' AND "day" < '2025-04-01T00:00:00.000Z'`);
    });
    it('getRangeCQL omits the condition of an open end', () => {
        expect(getRangeCQL(dateFilter(), [{ start: '2025-02-01T00:00:00.000Z', end: null }])).toBe(`"day" >= '2025-02-01T00:00:00.000Z'`);
        expect(getRangeCQL(numberFilter(), [{ start: null, end: 40.5 }])).toBe(`"pm10" <= 40.5`);
        expect(getRangeCQL(numberFilter(), [{ start: 10, end: 40.5 }])).toBe(`"pm10" >= 10 AND "pm10" <= 40.5`);
    });
    describe('conditions of open intervals and of the limits of the author', () => {
        const numbers = (range = {}) => ({ data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'v', valueAttributeType: 'number', range }, layout: {} });
        const dates = (range = {}) => ({ data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'd', valueAttributeType: 'date', range }, layout: { variant: 'slider', stepUnit: RANGE_STEP_UNITS.YEAR } });
        const LIMITS = { bounds: 'manual', min: 10, max: 90 };
        it('gives no condition without a selection, also with limits', () => {
            expect(getRangeCQL(numbers(), [])).toBe(null);
            expect(getRangeCQL(numbers(LIMITS), [])).toBe(null);
            expect(getRangeCQL(numbers(LIMITS), [{ start: null, end: null }])).toBe(null);
        });
        it('leaves open the end the user did not set', () => {
            expect(getRangeCQL(numbers(), [{ start: 20, end: null }])).toBe('"v" >= 20');
            expect(getRangeCQL(numbers(), [{ start: null, end: 40 }])).toBe('"v" <= 40');
            expect(getRangeCQL(numbers(), [{ start: 20, end: 40 }])).toBe('"v" >= 20 AND "v" <= 40');
        });
        it('does not use the limits read from the layer as conditions', () => {
            expect(getRangeCQL(numbers({ bounds: 'auto', min: 10, max: 90 }), [{ start: 20, end: null }])).toBe('"v" >= 20');
        });
        it('always adds the limits of the author to a selection', () => {
            expect(getRangeCQL(numbers(LIMITS), [{ start: 20, end: null }])).toBe('"v" >= 20 AND "v" >= 10 AND "v" <= 90');
            expect(getRangeCQL(numbers(LIMITS), [{ start: null, end: 40 }])).toBe('"v" <= 40 AND "v" >= 10 AND "v" <= 90');
            expect(getRangeCQL(numbers({ bounds: 'manual', min: 10 }), [{ start: null, end: 40 }])).toBe('"v" <= 40 AND "v" >= 10');
            expect(getRangeCQL(numbers({ bounds: 'manual', max: 90 }), [{ start: 20, end: null }])).toBe('"v" >= 20 AND "v" <= 90');
        });
        it('keeps a date step inside the limits of the author, which are whole days', () => {
            const range = { bounds: 'manual', min: '1900-06-15T00:00:00.000Z', max: '2000-03-10T00:00:00.000Z' };
            const selections = [{ start: '1900-08-01T00:00:00.000Z', end: '2000-02-01T00:00:00.000Z' }];
            expect(getRangeCQL(dates(range), selections)).toBe([
                `"d" >= '1900-01-01T00:00:00.000Z'`,
                `"d" < '2001-01-01T00:00:00.000Z'`,
                `"d" >= '1900-06-15T00:00:00.000Z'`,
                `"d" < '2000-03-11T00:00:00.000Z'`
            ].join(' AND '));
        });
    });
    describe('value for a dimension', () => {
        const CLOSED = { variant: 'slider', rangeEnds: 'both', forceSelection: true };
        const closedDates = (stepUnit = RANGE_STEP_UNITS.MONTH, range = {}) => ({ ...dateFilter(stepUnit), data: { ...dateFilter(stepUnit).data, range }, layout: { ...CLOSED, stepUnit } });
        it('includes both ends and the whole last step for dates', () => {
            const selections = [{ start: '2025-01-15T00:00:00.000Z', end: '2025-03-01T00:00:00.000Z' }];
            expect(getRangeDimensionValue(closedDates(), selections)).toBe('2025-01-01T00:00:00.000Z/2025-03-31T23:59:59.999Z');
            expect(getRangeDimensionValue(numberFilter(CLOSED), [{ start: 10, end: 40.5 }])).toBe('10/40.5');
        });
        it('has no value for an interval that can be open', () => {
            const selections = [{ start: '2025-01-15T00:00:00.000Z', end: '2025-03-01T00:00:00.000Z' }];
            expect(getRangeDimensionValue(dateFilter(), selections)).toBe(null);
            expect(getRangeDimensionValue({ ...closedDates(), layout: { ...closedDates().layout, forceSelection: false } }, selections)).toBe(null);
            expect(getRangeDimensionValue({ ...closedDates(), layout: { ...closedDates().layout, rangeEnds: 'min' } }, selections)).toBe(null);
            expect(getRangeDimensionValue({ ...closedDates(), layout: { ...closedDates().layout, rangeEnds: 'max' } }, selections)).toBe(null);
        });
        it('has no value until both ends are set', () => {
            expect(getRangeDimensionValue(closedDates(), [{ start: '2025-02-01T00:00:00.000Z', end: null }])).toBe(null);
            expect(getRangeDimensionValue(closedDates(), [{ start: null, end: '2025-02-01T00:00:00.000Z' }])).toBe(null);
            expect(getRangeDimensionValue(numberFilter(CLOSED), [{ start: 10, end: null }])).toBe(null);
            expect(getRangeDimensionValue(numberFilter(CLOSED), [])).toBe(null);
        });
        it('does not go beyond the limits of the author', () => {
            const range = { bounds: 'manual', min: '1900-06-15T00:00:00.000Z', max: '2000-03-10T00:00:00.000Z' };
            const selections = [{ start: '1900-08-01T00:00:00.000Z', end: '2000-02-01T00:00:00.000Z' }];
            expect(getRangeDimensionValue(closedDates(RANGE_STEP_UNITS.YEAR, range), selections)).toBe('1900-06-15T00:00:00.000Z/2000-03-10T23:59:59.999Z');
            const numbers = { ...numberFilter(CLOSED), data: { ...numberFilter().data, range: { bounds: 'manual', min: 10, max: 90 } } };
            expect(getRangeDimensionValue(numbers, [{ start: 20, end: 40 }])).toBe('20/40');
        });
    });
    it('getRangeCQL escapes the quotes of the attribute name', () => {
        const filter = { data: { valueAttribute: 'a"b', valueAttributeType: 'number' } };
        expect(getRangeCQL(filter, [{ start: 1, end: null }])).toBe('"a""b" >= 1');
    });
    it('getRangeCQL returns null without a selection', () => {
        expect(getRangeCQL(numberFilter(), [])).toBe(null);
        expect(getRangeCQL(numberFilter(), [{ start: null, end: null }])).toBe(null);
    });
    it('toRangeSelections and getRangeSelection round trip', () => {
        expect(toRangeSelections(null, null)).toEqual([]);
        expect(toRangeSelections(1, null)).toEqual([{ start: 1, end: null }]);
        expect(getRangeSelection(toRangeSelections(null, 5))).toEqual({ start: null, end: 5 });
        expect(getRangeSelection([])).toBe(null);
        expect(getRangeSelection(['a value'])).toBe(null);
    });
    it('isRangeAttributeType', () => {
        expect(['int', 'number', 'date', 'date-time', 'time', 'string', 'boolean'].map(isRangeAttributeType))
            .toEqual([true, true, true, true, true, false, false]);
    });
    it('isRangeFilter recognizes the continuous interval of the user defined source', () => {
        expect(isRangeFilter(numberFilter())).toBe(true);
        expect(isRangeFilter({ data: { dataSource: 'userDefined', userDefinedType: 'filterList' } })).toBe(false);
        expect(isRangeFilter({ data: { dataSource: 'features', userDefinedType: 'continuousInterval' } })).toBe(false);
        expect(isRangeFilter(undefined)).toBe(false);
    });
    it('getRangeStepUnit reads the unit of the domain, day by default', () => {
        expect(getRangeStepUnit(dateFilter(RANGE_STEP_UNITS.YEAR))).toBe('year');
        expect(getRangeStepUnit(numberFilter())).toBe('day');
        expect(getRangeStepUnit({ data: { range: { stepUnit: 'year' } } })).toBe('day');
    });
    it('offers the step units that fit the type of the attribute', () => {
        expect(getRangeStepUnits('date')).toEqual(['day', 'month', 'year']);
        expect(getRangeStepUnits('time')).toEqual(['second', 'minute', 'hour']);
        expect(getRangeStepUnits('date-time')).toEqual(['second', 'minute', 'hour', 'day', 'month', 'year']);
        const withUnit = (valueAttributeType, stepUnit) => ({ data: { valueAttributeType }, layout: { stepUnit } });
        expect(getRangeStepUnit(withUnit('date-time', 'minute'))).toBe('minute');
        expect(getRangeStepUnit(withUnit('date', 'minute'))).toBe('day');
        expect(getRangeStepUnit(withUnit('time', 'month'))).toBe('hour');
        expect(getRangeStepUnit(withUnit('time', undefined))).toBe('hour');
    });
    it('uses the step for the slider and what the field shows for the fields', () => {
        const filter = (valueAttributeType, variant) => ({ data: { valueAttributeType }, layout: { variant, stepUnit: 'month' } });
        expect(getRangePrecision(filter('date', 'slider'))).toBe('month');
        expect(getRangePrecision(filter('date-time', 'slider'))).toBe('month');
        expect(getRangePrecision(filter('date', 'fields'))).toBe('day');
        expect(getRangePrecision(filter('date-time', 'fields'))).toBe('second');
        expect(getRangePrecision(filter('time', 'fields'))).toBe('second');
    });
    it('accepts the limits of the author unless the minimum is after the maximum', () => {
        const withLimits = (range, valueAttributeType = 'number') => ({ data: { valueAttributeType, range } });
        expect(hasValidRangeLimits(withLimits({ bounds: 'manual', min: 10, max: 90 }))).toBe(true);
        expect(hasValidRangeLimits(withLimits({ bounds: 'manual', min: 90, max: 10 }))).toBe(false);
        expect(hasValidRangeLimits(withLimits({ bounds: 'manual', min: 90 }))).toBe(true);
        expect(hasValidRangeLimits(withLimits({ bounds: 'auto', min: 90, max: 10 }))).toBe(true);
        expect(hasValidRangeLimits(withLimits({ bounds: 'manual', min: '2024-02-01T00:00:00.000Z', max: '2024-01-01T00:00:00.000Z' }, 'date'))).toBe(false);
        expect(hasValidRangeLimits(withLimits(undefined))).toBe(true);
    });
    it('builds the selection of the whole interval', () => {
        expect(getFullRangeSelections({ min: 10, max: 90 })).toEqual([{ start: 10, end: 90 }]);
        expect(getFullRangeSelections({ min: null, max: 90 })).toEqual([]);
        expect(getFullRangeSelections(null)).toEqual([]);
    });
    it('gives no bounds when the minimum is after the maximum', () => {
        // a date before the year 1 comes from the service without its era
        expect(getValidRangeBounds({ min: '4713-01-01T00:00:00.000Z', max: '2000-06-08T00:00:00.000Z' }, 'date-time')).toEqual({ min: null, max: null });
        expect(getValidRangeBounds({ min: 90, max: 10 }, 'number')).toEqual({ min: null, max: null });
        expect(getValidRangeBounds({ min: '1990-01-01T00:00:00.000Z', max: '2000-06-08T00:00:00.000Z' }, 'date-time')).toEqual({ min: '1990-01-01T00:00:00.000Z', max: '2000-06-08T00:00:00.000Z' });
        expect(getValidRangeBounds({ min: 10, max: 10 }, 'number')).toEqual({ min: 10, max: 10 });
        expect(getValidRangeBounds({ min: 10, max: null }, 'number')).toEqual({ min: 10, max: null });
        expect(getValidRangeBounds(undefined, 'number')).toEqual({ min: null, max: null });
    });
    it('reads the dates of the services in the form of each type', () => {
        expect(toRangeDate('2024-01-31Z')).toBe('2024-01-31T00:00:00.000Z');
        expect(toRangeDate('2024-01-31')).toBe('2024-01-31T00:00:00.000Z');
        expect(toRangeDate('2024-01-31T06:20:00Z')).toBe('2024-01-31T06:20:00.000Z');
        expect(toRangeDate('1970-01-01T06:20:00Z')).toBe('1970-01-01T06:20:00.000Z');
        expect(toRangeDate('06:20:00Z')).toBe('1970-01-01T06:20:00.000Z');
        expect(toRangeDate(null)).toBe(null);
    });
    it('getRangeCQL uses the instant of a field with time, and the whole day of a date field', () => {
        const filter = (valueAttributeType) => ({ data: { valueAttribute: 'at', valueAttributeType }, layout: { variant: 'fields', stepUnit: 'day' } });
        const selections = [{ start: '2025-01-01T10:20:00.000Z', end: '2025-01-01T12:40:00.000Z' }];
        expect(getRangeCQL(filter('date-time'), selections)).toBe(`"at" >= '2025-01-01T10:20:00.000Z' AND "at" < '2025-01-01T12:40:01.000Z'`);
        expect(getRangeCQL(filter('date'), selections)).toBe(`"at" >= '2025-01-01T00:00:00.000Z' AND "at" < '2025-01-02T00:00:00.000Z'`);
        const times = [{ start: '1970-01-01T10:00:00.000Z', end: '1970-01-01T12:00:00.000Z' }];
        expect(getRangeCQL(filter('time'), times)).toBe(`"at" >= '1970-01-01T10:00:00.000Z' AND "at" < '1970-01-01T12:00:01.000Z'`);
    });
    it('isListRangeFilter recognizes the range selection of a list filter', () => {
        const listFilter = { data: { dataSource: 'features', valuesFrom: 'grouped' }, layout: { selectionMode: 'range' } };
        expect(isListRangeFilter(listFilter)).toBe(true);
        expect(isListRangeFilter({ ...listFilter, layout: { selectionMode: 'single' } })).toBe(false);
        expect(isListRangeFilter(numberFilter({ selectionMode: 'range' }))).toBe(false);
    });
    it('getFilterDimensionValue gives an interval for ranges and a value for the other filters', () => {
        const listFilter = { data: { dataSource: 'features', valuesFrom: 'grouped' }, layout: { selectionMode: 'range' } };
        expect(getFilterDimensionValue(numberFilter({ rangeEnds: 'both', forceSelection: true }), [{ start: 10, end: 40.5 }])).toBe('10/40.5');
        expect(getFilterDimensionValue(listFilter, [1990, 1991, 1992])).toBe('1990/1992');
        expect(getFilterDimensionValue(listFilter, [1990])).toBe(1990);
        expect(getFilterDimensionValue({ ...listFilter, layout: { selectionMode: 'single' } }, [{ value: 'a' }])).toBe('a');
        expect(getFilterDimensionValue(listFilter, [])).toBe(null);
    });
});
