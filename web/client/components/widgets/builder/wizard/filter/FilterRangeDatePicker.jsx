/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';
import PropTypes from 'prop-types';
import isNil from 'lodash/isNil';
import moment from 'moment';
import DateTimePicker from '../../../../misc/datetimepicker';
import utcDateWrapper from '../../../../misc/enhancers/utcDateWrapper';
import { getTimezoneOffsetMillis } from '../../../../../utils/TimeUtils';
import { getDisplayDateFormats } from '../../../../../utils/AttributeFormatUtils';
import { toRangeDate } from '../../../../../utils/FilterRangeUtils';

const DATE = 'date';
const DATE_TIME = 'date-time';
const TIME = 'time';

// The same picker of the attribute table and of the filter panel: it shows a UTC date as it is, in any timezone.
const UTCDateTimePicker = utcDateWrapper({
    dateProp: 'value',
    dateTypeProp: 'type',
    setDateProp: 'onChange'
})(DateTimePicker);

// Without limits the calendar stops at the years 1900 and 2099: these let it reach any date of the data.
const FIRST_DATE = new Date(-62135596800000);
const LAST_DATE = new Date(253402300799999);

// The calendar compares its limits with the dates it shows, which are UTC dates read as local ones.
const toCalendarDate = (value) => {
    const date = new Date(value);
    return new Date(date.getTime() + getTimezoneOffsetMillis(date));
};

// The picker reads a date without time and a time in the short forms of the attribute table: `2020-01-31Z`, `10:30:00Z`.
const toPickerValue = (value, type) => {
    if (isNil(value)) {
        return null;
    }
    if (type === DATE) {
        return `${moment.utc(value).format('YYYY-MM-DD')}Z`;
    }
    return type === TIME ? `${moment.utc(value).format('HH:mm:ss')}Z` : value;
};

// The date part the picker gives to a time is not meaningful: a time is always a time of the same day.
const fromPickerValue = (value, type) => {
    if (isNil(value)) {
        return null;
    }
    return type === TIME ? toRangeDate(`${moment.utc(value).format('HH:mm:ss')}Z`) : value;
};

/**
 * Date field of a continuous interval, for the value of an end or for a limit.
 * It shows what the type of the attribute holds: the calendar for a date,
 * the calendar and the time for a date with time, only the time for a time.
 * @prop {string} value UTC date in ISO format
 * @prop {string} type type of the attribute: `date`, `date-time` or `time`
 * @prop {string} format display format; the one of the language of the user when missing
 * @prop {string} min smallest date offered, in ISO format
 * @prop {string} max largest date offered, in ISO format
 * @prop {string} placeholder text of the empty field
 * @prop {function} onChange called with the new ISO date, or `null` when the field is emptied
 */
const FilterRangeDatePicker = ({ value, type = DATE, format, locale, min, max, placeholder, onChange = () => {}, disabled }) => (
    <UTCDateTimePicker
        type={type}
        datePropFormat="full-iso"
        calendar={type !== TIME}
        time={type !== DATE}
        format={format ?? getDisplayDateFormats(undefined, locale)[type]}
        value={toPickerValue(value, type)}
        {...(placeholder ? { placeholder } : {})}
        disabled={disabled}
        {...(type === TIME ? {} : { min: isNil(min) ? FIRST_DATE : toCalendarDate(min), max: isNil(max) ? LAST_DATE : toCalendarDate(max) })}
        onChange={(date) => onChange(fromPickerValue(date, type))}
    />
);

FilterRangeDatePicker.propTypes = {
    value: PropTypes.string,
    type: PropTypes.oneOf([DATE, DATE_TIME, TIME]),
    format: PropTypes.string,
    locale: PropTypes.string,
    min: PropTypes.string,
    max: PropTypes.string,
    placeholder: PropTypes.string,
    onChange: PropTypes.func,
    disabled: PropTypes.bool
};

export default FilterRangeDatePicker;
