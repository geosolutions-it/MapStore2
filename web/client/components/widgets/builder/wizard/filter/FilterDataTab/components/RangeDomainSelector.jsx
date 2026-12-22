/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';
import PropTypes from 'prop-types';
import { FormGroup, ControlLabel, InputGroup, HelpBlock } from 'react-bootstrap';
import Select from 'react-select';
import isNil from 'lodash/isNil';
import Message from '../../../../../../I18N/Message';
import IntlNumberFormControl from '../../../../../../I18N/IntlNumberFormControl';
import FilterRangeDatePicker from '../../FilterRangeDatePicker';
import { useLocalizedOptions } from '../../hooks/useLocalizedOptions';
import { RANGE_BOUNDS_OPTIONS, RANGE_BOUNDS_TYPES } from '../constants';
import { isRangeDateType } from '../../../../../../../utils/FilterRangeUtils';

/**
 * Domain of a continuous interval: its limits, read from the layer or set by the author.
 * @prop {object} value `{ bounds, min, max }`
 * @prop {string} attributeType type of the value attribute, to pick date or number inputs
 * @prop {function} onChange called with the new domain
 * @prop {string} locale language of the user, for the date format
 */
const RangeDomainSelector = ({ value = {}, attributeType, onChange = () => {}, locale }) => {
    const bounds = value.bounds ?? RANGE_BOUNDS_TYPES.AUTO;
    const { localizedOptions, localizedSelectedOption } = useLocalizedOptions(
        RANGE_BOUNDS_OPTIONS,
        RANGE_BOUNDS_OPTIONS.find(option => option.value === bounds)
    );
    const isDate = isRangeDateType(attributeType);
    const toNumberOrNull = (text) => (text === '' || isNaN(Number(text)) ? null : Number(text));
    const setBound = (key, bound) => onChange({ ...value, bounds, [key]: bound });
    // Each limit is bounded by the other one, so the minimum cannot pass the maximum.
    const otherLimit = { min: { max: value.max }, max: { min: value.min } };
    const hasBothLimits = !isNil(value.min) && !isNil(value.max);
    const isInverted = hasBothLimits && (isDate ? value.min > value.max : Number(value.min) > Number(value.max));
    const renderBound = (key) => (isDate
        ? <FilterRangeDatePicker
            key={`${key}-${value[key] ?? 'empty'}`}
            type={attributeType}
            locale={locale}
            value={value[key]}
            {...otherLimit[key]}
            onChange={(date) => setBound(key, date)}
        />
        : <IntlNumberFormControl
            {...(isNil(otherLimit[key].min) ? {} : { min: otherLimit[key].min })}
            {...(isNil(otherLimit[key].max) ? {} : { max: otherLimit[key].max })}
            value={value[key] ?? ''}
            onChange={(text) => setBound(key, toNumberOrNull(text))}
        />);
    return (
        <>
            <FormGroup className="form-group-flex">
                <ControlLabel><Message msgId="widgets.filterWidget.rangeBounds" /></ControlLabel>
                <InputGroup>
                    <Select
                        clearable={false}
                        value={localizedSelectedOption}
                        options={localizedOptions}
                        onChange={(option) => onChange({ ...value, bounds: option?.value })}
                    />
                </InputGroup>
            </FormGroup>
            {bounds === RANGE_BOUNDS_TYPES.MANUAL
                ? (
                    <>
                        <FormGroup className="form-group-flex ms-filter-range-bounds-inputs" validationState={isInverted ? 'error' : null}>
                            <ControlLabel><Message msgId="widgets.filterWidget.rangeMin" /></ControlLabel>
                            {renderBound('min')}
                            <ControlLabel><Message msgId="widgets.filterWidget.rangeMax" /></ControlLabel>
                            {renderBound('max')}
                        </FormGroup>
                        <HelpBlock><Message msgId="widgets.filterWidget.rangeBoundsManualDescription" /></HelpBlock>
                    </>
                )
                : <HelpBlock><Message msgId="widgets.filterWidget.rangeBoundsAutoDescription" /></HelpBlock>}
        </>
    );
};

RangeDomainSelector.propTypes = {
    value: PropTypes.object,
    attributeType: PropTypes.string,
    onChange: PropTypes.func,
    locale: PropTypes.string
};

export default RangeDomainSelector;
