/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React, { useEffect, useRef, useState } from 'react';
import { FormGroup, ControlLabel, InputGroup, FormControl, Panel, Glyphicon, Collapse, Checkbox, Button, OverlayTrigger, Tooltip, HelpBlock } from 'react-bootstrap';
import Select from 'react-select';
import ColorSelector from '../../../../style/ColorSelector';
import FontAwesomeIconSelector from './FontAwesomeIconSelector/FontAwesomeIconSelector';
import SwitchButton from '../../../../misc/switch/SwitchButton';
import FlexBox from '../../../../layout/FlexBox';
import Message from '../../../../I18N/Message';
import { useLocalizedOptions } from './hooks/useLocalizedOptions';
import localizedProps from '../../../../misc/enhancers/localizedProps';
import InfoPopover from '../../../widget/InfoPopover';
import { USER_DEFINED_TYPES } from './FilterDataTab/constants';
import { TARGET_TYPES, isLayerDimensionTarget } from '../../../../../utils/InteractionUtils';
import {
    isRangeFilter,
    isRangeDateType,
    getRangeStepUnits,
    getRangeStepUnit,
    RANGE_SELECTION_MODE,
    RANGE_VARIANTS,
    RANGE_ENDS,
    RANGE_STEP_UNITS
} from '../../../../../utils/FilterRangeUtils';

const LocalizedFormControl = localizedProps('placeholder')(FormControl);
const TICK_INPUT_DEBOUNCE_TIME = 300;
const parseTickList = (value) => {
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

const normalizeTickAngle = (value) => {
    const angle = Number(value);
    if (!Number.isFinite(angle)) {
        return -90;
    }
    return Math.max(-90, Math.min(90, angle));
};

const TickAngleControl = ({
    value = -90,
    onChange = () => {}
}) => {
    const normalizedValue = normalizeTickAngle(value);
    const [inputValue, setInputValue] = useState(String(normalizedValue));

    useEffect(() => {
        setInputValue(String(normalizedValue));
    }, [normalizedValue]);

    const commitValue = (nextValue) => {
        onChange(normalizeTickAngle(nextValue));
    };

    return (
        <div className="ms-filter-tick-angle-control">
            <FormControl
                className="ms-filter-tick-angle-range"
                type="range"
                min={-90}
                max={90}
                step={1}
                value={normalizedValue}
                onChange={(event) => commitValue(event.target.value)}
            />
            <FormControl
                className="ms-filter-tick-angle-number"
                type="number"
                min={-90}
                max={90}
                step={1}
                value={inputValue}
                onChange={(event) => {
                    const nextValue = event.target.value;
                    setInputValue(nextValue);
                    if (nextValue !== '') {
                        commitValue(nextValue);
                    }
                }}
                style={{ width: 68, flex: '0 0 68px', textAlign: 'right' }}
            />
        </div>
    );
};

// Keep typing local and debounced layout update later.
const DebouncedLocalizedFormControl = ({
    value = '',
    onChange = () => {},
    debounceTime = TICK_INPUT_DEBOUNCE_TIME,
    ...props
}) => {
    const inputValue = value || '';
    const [localValue, setLocalValue] = useState(inputValue);
    const committedValue = useRef(inputValue);
    const onChangeRef = useRef(onChange);

    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    useEffect(() => {
        committedValue.current = inputValue;
        setLocalValue(inputValue);
    }, [inputValue]);

    useEffect(() => {
        let timeout;
        if (localValue !== committedValue.current) {
            timeout = setTimeout(() => {
                committedValue.current = localValue;
                onChangeRef.current(localValue);
            }, debounceTime);
        }
        return () => {
            if (timeout) {
                clearTimeout(timeout);
            }
        };
    }, [localValue, debounceTime]);

    return (
        <LocalizedFormControl
            {...props}
            value={localValue}
            onChange={(event) => setLocalValue(event.target.value)}
        />
    );
};

const SELECTION_MODE_OPTIONS = [
    { value: 'multiple', label: 'Multiple', labelKey: 'widgets.filterWidget.multiple' },
    { value: 'single', label: 'Single', labelKey: 'widgets.filterWidget.single' },
    { value: RANGE_SELECTION_MODE, label: 'Range', labelKey: 'widgets.filterWidget.rangeSelection' }
];

const RANGE_ENDS_OPTIONS = [
    { value: RANGE_ENDS.BOTH, label: 'From - to', labelKey: 'widgets.filterWidget.rangeEndsBoth' },
    { value: RANGE_ENDS.MIN, label: 'From only', labelKey: 'widgets.filterWidget.rangeEndsMin' },
    { value: RANGE_ENDS.MAX, label: 'Up to only', labelKey: 'widgets.filterWidget.rangeEndsMax' }
];

const RANGE_STEP_UNIT_OPTIONS = [
    { value: RANGE_STEP_UNITS.SECOND, label: 'Second', labelKey: 'widgets.filterWidget.rangeStepSecond' },
    { value: RANGE_STEP_UNITS.MINUTE, label: 'Minute', labelKey: 'widgets.filterWidget.rangeStepMinute' },
    { value: RANGE_STEP_UNITS.HOUR, label: 'Hour', labelKey: 'widgets.filterWidget.rangeStepHour' },
    { value: RANGE_STEP_UNITS.DAY, label: 'Day', labelKey: 'widgets.filterWidget.rangeStepDay' },
    { value: RANGE_STEP_UNITS.MONTH, label: 'Month', labelKey: 'widgets.filterWidget.rangeStepMonth' },
    { value: RANGE_STEP_UNITS.YEAR, label: 'Year', labelKey: 'widgets.filterWidget.rangeStepYear' }
];

const DIRECTION_OPTIONS = [
    { value: 'horizontal', label: 'Horizontal', labelKey: 'widgets.filterWidget.directionHorizontal' },
    { value: 'vertical', label: 'Vertical', labelKey: 'widgets.filterWidget.directionVertical' }
];

const isInteractionFromFilter = (interaction, filterId) => {
    if (!filterId) {
        return false;
    }
    return interaction?.source?.nodePath?.includes(filterId);
};

const FilterLayoutTab = ({
    data = {},
    onChange = () => {},
    onEditorChange = () => {},
    selections = {},
    selectableItems = [],
    interactions = []
}) => {
    const layout = data?.layout || {};
    const isRange = isRangeFilter(data);
    const clearSelection = () => onEditorChange('selections', { ...selections, [data.id]: [] });
    const filterItems = Array.isArray(selectableItems) ? selectableItems : [];
    const [expandedPanel, setExpandedPanel] = useState("items");
    const isStyleList = data?.data?.userDefinedType === USER_DEFINED_TYPES.STYLE_LIST;
    const showTickAutofillButton = layout.variant === 'slider'
        && filterItems.some(item => item?.id !== undefined && item?.id !== null && item?.id !== '');
    const showTickLabelsAutofillButton = typeof layout.tickValues === 'string'
        ? !!layout.tickValues.trim()
        : Array.isArray(layout.tickValues) && layout.tickValues.length > 0;

    // Localized options for selection mode
    const selectedSelectionMode = SELECTION_MODE_OPTIONS.find(opt => opt.value === layout.selectionMode);
    const { localizedOptions: localizedSelectionModeOptions, localizedSelectedOption: localizedSelectedSelectionMode } = useLocalizedOptions(
        SELECTION_MODE_OPTIONS,
        selectedSelectionMode
    );

    // Localized options for direction
    const selectedDirection = DIRECTION_OPTIONS.find(opt => opt.value === layout.direction);
    const { localizedOptions: localizedDirectionOptions, localizedSelectedOption: localizedSelectedDirection } = useLocalizedOptions(
        DIRECTION_OPTIONS,
        selectedDirection
    );
    const selectedRangeEnds = RANGE_ENDS_OPTIONS.find(opt => opt.value === (layout.rangeEnds ?? RANGE_ENDS.BOTH));
    const { localizedOptions: localizedRangeEndsOptions, localizedSelectedOption: localizedSelectedRangeEnds } = useLocalizedOptions(
        RANGE_ENDS_OPTIONS,
        selectedRangeEnds
    );
    const isSliderVariant = layout.variant === 'slider';
    const rangeAttributeType = data?.data?.valueAttributeType;
    const isDateRange = isRange && isRangeDateType(rangeAttributeType);
    // The step moves the handles of the slider and the arrows of a number field. A date field has no step.
    const showRangeStep = isRange && (isSliderVariant || !isDateRange);
    // The units offered depend on what the attribute holds: a date, a time or both.
    const rangeStepUnitOptions = RANGE_STEP_UNIT_OPTIONS.filter(option => getRangeStepUnits(rangeAttributeType).includes(option.value));
    const { localizedOptions: localizedStepUnitOptions, localizedSelectedOption: localizedSelectedStepUnit } = useLocalizedOptions(
        rangeStepUnitOptions,
        rangeStepUnitOptions.find(option => option.value === getRangeStepUnit(data))
    );
    const isRangeSelection = layout.selectionMode === RANGE_SELECTION_MODE;
    const hasConnectedApplyDimensionInteraction = interactions.some(interaction =>
        interaction?.plugged
        && interaction?.targetType === TARGET_TYPES.APPLY_DIMENSION
        && isInteractionFromFilter(interaction, data?.id)
    );
    const isRangeDimensionSource = isRange && hasConnectedApplyDimensionInteraction;
    const showTicks = layout.showTicks !== false;
    const tickAngle = normalizeTickAngle(layout.tickAngle);
    const sliderOption = { value: 'slider', label: 'Slider' };
    const listVariantOptions = [
        { value: 'checkbox', label: 'Checkbox' },
        { value: 'button', label: 'Button' },
        { value: 'dropdown', label: 'Dropdown' },
        { value: 'switch', label: 'Switch' },
        ...(layout.selectionMode === 'single' || isRangeSelection ? [sliderOption] : [])
    ];
    // A continuous interval has no items to list: its values are typed in fields or picked on the slider.
    // A range of items is picked between two of them, so it is offered with the slider only.
    const variantOptions = isRange
        ? [{ value: RANGE_VARIANTS.FIELDS, label: <Message msgId="widgets.filterWidget.rangeFields" /> }, sliderOption]
        : listVariantOptions.filter(option => !isRangeSelection || option.value === 'slider');
    // The timeline and a chart axis take a single instant, so a range is not offered while one of them is connected.
    const hasConnectedInstantDimensionInteraction = interactions.some(interaction =>
        interaction?.plugged
        && interaction?.targetType === TARGET_TYPES.APPLY_DIMENSION
        && isInteractionFromFilter(interaction, data?.id)
        && !isLayerDimensionTarget(interaction?.target?.nodePath)
    );
    // Selection modes that cannot be chosen now, with the message that explains why when there is one.
    const disabledSelectionModes = {
        ...(isSliderVariant || hasConnectedApplyDimensionInteraction ? {
            multiple: hasConnectedApplyDimensionInteraction ? 'widgets.filterWidget.applyDimensionSelectionModeDisabledTooltip' : undefined
        } : {}),
        ...(hasConnectedInstantDimensionInteraction ? { [RANGE_SELECTION_MODE]: 'widgets.filterWidget.applyDimensionRangeLayerOnlyTooltip' } : {})
    };
    const localizedSelectionModeOptionsWithDisabledMultiple = localizedSelectionModeOptions
        // a continuous interval is always a range between two ends
        .filter(opt => !isRange || opt.value === RANGE_SELECTION_MODE)
        .map(opt => (
            opt.value in disabledSelectionModes
                ? { ...opt, disabled: true, disabledMsgId: disabledSelectionModes[opt.value] }
                : opt
        ));

    const renderSelectionModeOption = option => {
        if (!option.disabledMsgId) {
            return option.label;
        }
        return (
            <OverlayTrigger
                placement="top"
                overlay={<Tooltip id={`ms-filter-selection-mode-${option.value}-tooltip`}><Message msgId={option.disabledMsgId} /></Tooltip>}
            >
                <span>{option.label}</span>
            </OverlayTrigger>
        );
    };

    const handlePanelToggle = (panelName) => {
        setExpandedPanel(expandedPanel === panelName ? null : panelName);
    };

    const handleVariantChange = (val) => {
        onChange('layout.variant', val?.value);
        if (val?.value === 'slider' && !isRange && !isRangeSelection) {
            onChange('layout.selectionMode', 'single');
            onEditorChange('selections', {
                ...selections,
                [data.id]: selections?.[data.id]?.length > 0 ? [selections[data.id][0]] : []
            });
        }
    };

    const handleSelectionModeChange = (val) => {
        const nextSelectionMode = val?.value;
        const currentSelections = selections?.[data.id] || [];
        onChange('layout.selectionMode', nextSelectionMode);
        onEditorChange('selections', {
            ...selections,
            // a range holds the items between two of them, so it does not keep a previous selection
            [data.id]: nextSelectionMode === 'single'
                ? currentSelections.slice(0, 1)
                : (nextSelectionMode === RANGE_SELECTION_MODE ? [] : currentSelections)
        });
        if (nextSelectionMode === RANGE_SELECTION_MODE) {
            onChange('layout.variant', 'slider');
        } else if (nextSelectionMode === 'multiple' && isSliderVariant) {
            onChange('layout.variant', 'checkbox');
        }
    };

    const handleAutofillTickValues = () => {
        const tickValues = filterItems
            .map(item => item?.id)
            .filter(item => item !== undefined && item !== null && item !== '')
            .join(', ');
        onChange('layout.tickValues', tickValues);
    };

    const handleAutofillTickLabels = () => {
        const tickLabels = parseTickList(layout.tickValues)
            .map(value => {
                if (value === '') {
                    return '';
                }
                const matchedItem = filterItems.find(item => String(item?.id) === String(value));
                return matchedItem ? matchedItem.label ?? matchedItem.id : '';
            })
            .join(', ');
        onChange('layout.tickLabels', tickLabels);
    };

    return (
        <div className="ms-filter-wizard-layout-tab">
            <Panel
                className="ms-filter-title-panel"
                header={
                    <FlexBox style={{ width: '100%' }}>
                        <div
                            onClick={() => handlePanelToggle('title')}
                            className="accordion-title"
                        >
                            <Glyphicon glyph={expandedPanel === 'title' ? 'bottom' : 'next'} style={{ marginRight: 8 }} />
                            <strong style={{ color: 'inherit' }}><Message msgId="widgets.filterWidget.title" /></strong>
                        </div>
                        <FlexBox.Fill />
                        <div style={{height: 20}} onClick={(e) => e.stopPropagation()}>
                            <SwitchButton
                                checked={!layout.titleDisabled}
                                onChange={(checked) => onChange('layout.titleDisabled', !checked)}
                                className="mapstore-switch-btn-xs"
                            />
                        </div>
                    </FlexBox>
                }
            >
                {expandedPanel === 'title' && (
                    <Collapse in>
                        <div>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.label" /></ControlLabel>
                                <InputGroup>
                                    <FormControl
                                        type="text"
                                        value={layout.label || ''}
                                        placeholder="Enter label for title..."
                                        onChange={(e) => {
                                            onChange('layout.label', e.target.value);
                                        }}
                                    />
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.description" /></ControlLabel>
                                <InputGroup>
                                    <LocalizedFormControl
                                        componentClass="textarea"
                                        rows={2}
                                        value={layout.description || ''}
                                        placeholder="widgets.filterWidget.descriptionPlaceholder"
                                        onChange={(e) => {
                                            onChange('layout.description', e.target.value);
                                        }}
                                    />
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.icon" /></ControlLabel>
                                <InputGroup>
                                    <FontAwesomeIconSelector
                                        value={layout.icon}
                                        onChange={(iconName) => onChange('layout.icon', iconName)}
                                    />
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.fontSize" /></ControlLabel>
                                <InputGroup>
                                    <FormControl
                                        type="number"
                                        value={layout.titleStyle?.fontSize || ''}
                                        placeholder="Enter font size..."
                                        min={8}
                                        max={72}
                                        onChange={(e) => {
                                            const value = e.target.value === '' ? undefined : parseInt(e.target.value, 10);
                                            onChange('layout.titleStyle.fontSize', value);
                                        }}
                                    />
                                    <InputGroup.Addon>px</InputGroup.Addon>
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.fontWeight" /></ControlLabel>
                                <InputGroup>
                                    <Select
                                        value={layout.titleStyle?.fontWeight}
                                        options={[
                                            { value: 'normal', label: 'Normal' },
                                            { value: 'bold', label: 'Bold' }
                                        ]}
                                        placeholder="Select font weight..."
                                        onChange={(val) => onChange('layout.titleStyle.fontWeight', val?.value)}
                                    />
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.fontStyle" /></ControlLabel>
                                <InputGroup>
                                    <Select
                                        value={layout.titleStyle?.fontStyle}
                                        options={[
                                            { value: 'normal', label: 'Normal' },
                                            { value: 'italic', label: 'Italic' }
                                        ]}
                                        placeholder="Select font style..."
                                        onChange={(val) => onChange('layout.titleStyle.fontStyle', val?.value)}
                                    />
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.color" /></ControlLabel>
                                <InputGroup>
                                    <ColorSelector
                                        color={layout.titleStyle?.textColor}
                                        format="hex6"
                                        onChangeColor={(color) => onChange('layout.titleStyle.textColor', color)}
                                        disableAlpha
                                    />
                                </InputGroup>
                            </FormGroup>
                        </div>
                    </Collapse>
                )}
            </Panel>
            <Panel
                className="ms-filter-items-panel"
                header={
                    <div
                        onClick={() => handlePanelToggle('items')}
                        className="accordion-title"
                    >
                        <Glyphicon glyph={expandedPanel === 'items' ? 'bottom' : 'next'} style={{ marginRight: 8 }} />
                        <strong ><Message msgId="widgets.filterWidget.items" /></strong>
                    </div>
                }
            >
                {expandedPanel === 'items' && (
                    <Collapse in>
                        <div>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.variant" /></ControlLabel>
                                <InputGroup>
                                    <Select
                                        clearable={false}
                                        value={layout.variant}
                                        options={variantOptions}
                                        placeholder="Select variant..."
                                        onChange={handleVariantChange}
                                    />
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel><Message msgId="widgets.filterWidget.selectionMode" /></ControlLabel>
                                <InputGroup>
                                    <Select
                                        clearable={false}
                                        value={localizedSelectedSelectionMode}
                                        options={localizedSelectionModeOptionsWithDisabledMultiple}
                                        placeholder="Select selection mode..."
                                        disabled={isStyleList || isRange}
                                        optionRenderer={renderSelectionModeOption}
                                        onChange={handleSelectionModeChange}
                                    />
                                </InputGroup>
                            </FormGroup>
                            {isRange && (
                                <FormGroup className="form-group-flex">
                                    <ControlLabel><Message msgId="widgets.filterWidget.rangeEnds" /></ControlLabel>
                                    <InputGroup>
                                        <Select
                                            clearable={false}
                                            value={localizedSelectedRangeEnds}
                                            // a connected dimension needs both ends
                                            options={localizedRangeEndsOptions.map(option => (
                                                { ...option, disabled: isRangeDimensionSource && option.value !== RANGE_ENDS.BOTH }))}
                                            onChange={(val) => {
                                                onChange('layout.rangeEnds', val?.value);
                                                // the ends shown change, so an interval set on the hidden end is not kept
                                                clearSelection();
                                            }}
                                        />
                                    </InputGroup>
                                </FormGroup>
                            )}
                            {showRangeStep && (
                                <FormGroup className="form-group-flex">
                                    <ControlLabel><Message msgId="widgets.filterWidget.rangeStep" /></ControlLabel>
                                    <InputGroup>
                                        {isDateRange
                                            ? <Select
                                                clearable={false}
                                                value={localizedSelectedStepUnit}
                                                options={localizedStepUnitOptions}
                                                onChange={(option) => onChange('layout.stepUnit', option?.value)}
                                            />
                                            : <LocalizedFormControl
                                                type="number"
                                                min={0}
                                                step="any"
                                                placeholder="widgets.filterWidget.rangeStepAuto"
                                                value={layout.step ?? ''}
                                                onChange={(e) => onChange('layout.step', e.target.value === '' ? undefined : Number(e.target.value))}
                                            />}
                                    </InputGroup>
                                </FormGroup>
                            )}
                            {!isSliderVariant && !isRange && (
                                <FormGroup className="form-group-flex ms-filter-direction-form-group">
                                    <ControlLabel><Message msgId="widgets.filterWidget.direction" /></ControlLabel>
                                    <InputGroup>
                                        <Select
                                            value={localizedSelectedDirection}
                                            options={localizedDirectionOptions}
                                            placeholder="Select direction..."
                                            onChange={(val) => onChange('layout.direction', val?.value)}
                                            clearable={false}
                                        />
                                    </InputGroup>
                                </FormGroup>
                            )}
                            <FormGroup className="form-group-flex">
                                <ControlLabel>
                                    <Message msgId={layout.variant === 'slider' ? 'height' : 'widgets.filterWidget.maxHeight'} />
                                </ControlLabel>
                                <InputGroup>
                                    <LocalizedFormControl
                                        className="ms-filter-layout-max-height"
                                        type="number"
                                        min={0}
                                        value={layout.maxHeight || ''}
                                        placeholder={layout.variant === 'slider' ? 'styleeditor.placeholderInput' : 'widgets.filterWidget.maxHeightPlaceholder'}
                                        onKeyDown={(e) => {
                                            if (e.key === '-' || e.key === 'Subtract') {
                                                e.preventDefault();
                                            }
                                        }}
                                        onPaste={(e) => {
                                            if (e.clipboardData?.getData('text')?.includes('-')) {
                                                e.preventDefault();
                                            }
                                        }}
                                        onChange={(e) => {
                                            if (e.target.value.includes('-')) {
                                                return;
                                            }
                                            const value = e.target.value === '' ? undefined : parseInt(e.target.value, 10);
                                            onChange('layout.maxHeight', value);
                                        }}
                                    />
                                </InputGroup>
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel>
                                    <Message msgId="widgets.filterWidget.showSelectAllClear" />
                                </ControlLabel>

                                <Checkbox
                                    checked={layout.showSelectAll !== false}
                                    onChange={() => onChange('layout.showSelectAll', !(layout.showSelectAll !== false))}
                                />
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel>
                                    <Message msgId="widgets.filterWidget.showNoTargetsInfoLabel" />&nbsp;
                                    <InfoPopover
                                        placement="top"
                                        text={<Message msgId="widgets.filterWidget.showNoTargetsInfoDescription" />}
                                        iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                    />
                                </ControlLabel>
                                <Checkbox
                                    checked={layout.showNoTargetsInfo !== false}
                                    onChange={() => onChange('layout.showNoTargetsInfo', !(layout.showNoTargetsInfo !== false))}
                                />
                            </FormGroup>

                            <FormGroup className="form-group-flex">
                                <ControlLabel>
                                    <Message msgId="widgets.filterWidget.forceSelection" />&nbsp;
                                    <InfoPopover
                                        placement="top"
                                        text={<Message msgId="widgets.filterWidget.forceSelectionTooltip" />}
                                        iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                    />
                                </ControlLabel>
                                <Checkbox
                                    checked={layout.forceSelection}
                                    // a connected dimension needs an interval that cannot be emptied
                                    disabled={isRangeDimensionSource && layout.forceSelection === true}
                                    onChange={() => onChange('layout.forceSelection', !layout.forceSelection)}
                                />
                            </FormGroup>
                            {isRangeDimensionSource && (
                                <HelpBlock><Message msgId="widgets.filterWidget.applyDimensionClosedIntervalLocked" /></HelpBlock>
                            )}
                            {isSliderVariant && (
                                <>
                                    <FormGroup className="form-group-flex">
                                        <ControlLabel>
                                            <Message msgId="widgets.filterWidget.showSelectedValue" />
                                            &nbsp;
                                            <InfoPopover
                                                placement="top"
                                                text={<Message msgId="widgets.filterWidget.showSelectedValueTooltip" />}
                                                iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                            />
                                        </ControlLabel>
                                        <Checkbox
                                            checked={layout.showSelectedValue ?? layout.showValueLabel !== false}
                                            onChange={() => onChange('layout.showSelectedValue', !(layout.showSelectedValue ?? layout.showValueLabel !== false))}
                                        />
                                    </FormGroup>
                                    <FormGroup className="form-group-flex">
                                        <ControlLabel>
                                            <Message msgId="widgets.filterWidget.showTicks" />
                                            &nbsp;
                                            <InfoPopover
                                                placement="top"
                                                text={<Message msgId="widgets.filterWidget.showTicksTooltip" />}
                                                iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                            />
                                        </ControlLabel>
                                        <Checkbox
                                            checked={showTicks}
                                            onChange={() => onChange('layout.showTicks', !showTicks)}
                                        />
                                    </FormGroup>
                                    {showTicks && (
                                        <>
                                            <FormGroup className="form-group-flex">
                                                <ControlLabel>
                                                    <Message msgId="widgets.filterWidget.tickAngle" />
                                                    &nbsp;
                                                    <InfoPopover
                                                        placement="top"
                                                        text={<Message msgId="widgets.filterWidget.tickAngleTooltip" />}
                                                        iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                                    />
                                                </ControlLabel>
                                                <TickAngleControl
                                                    value={tickAngle}
                                                    onChange={(nextTickAngle) => onChange('layout.tickAngle', nextTickAngle)}
                                                />
                                            </FormGroup>
                                            {!isRange && (<>
                                                <FormGroup className="form-group-flex">
                                                    <ControlLabel>
                                                        <Message msgId="widgets.filterWidget.tickValues" />
                                                    &nbsp;
                                                        <InfoPopover
                                                            placement="top"
                                                            text={<Message msgId="widgets.filterWidget.tickValuesTooltip" />}
                                                            iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                                        />
                                                    </ControlLabel>
                                                    <InputGroup>
                                                        <DebouncedLocalizedFormControl
                                                            type="text"
                                                            value={layout.tickValues || ''}
                                                            placeholder="widgets.filterWidget.tickValuesPlaceholder"
                                                            onChange={(value) => onChange('layout.tickValues', value)}
                                                        />
                                                        {showTickAutofillButton && (
                                                            <InputGroup.Button>
                                                                <OverlayTrigger
                                                                    placement="top"
                                                                    overlay={(
                                                                        <Tooltip id="ms-filter-slider-fill-tick-values-tooltip">
                                                                            <Message msgId="widgets.filterWidget.fillTickValuesTooltip" />
                                                                        </Tooltip>
                                                                    )}
                                                                >
                                                                    <Button
                                                                        className="ms-filter-slider-fill-tick-values-btn"
                                                                        bsSize="small"
                                                                        onClick={handleAutofillTickValues}
                                                                    >
                                                                        <Glyphicon glyph="list" />
                                                                    </Button>
                                                                </OverlayTrigger>
                                                            </InputGroup.Button>
                                                        )}
                                                    </InputGroup>
                                                </FormGroup>
                                                <FormGroup className="form-group-flex">
                                                    <ControlLabel>
                                                        <Message msgId="widgets.filterWidget.tickLabels" />
                                                    &nbsp;
                                                        <InfoPopover
                                                            placement="top"
                                                            text={<Message msgId="widgets.filterWidget.tickLabelsTooltip" />}
                                                            iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                                        />
                                                    </ControlLabel>
                                                    <InputGroup>
                                                        <DebouncedLocalizedFormControl
                                                            type="text"
                                                            value={layout.tickLabels || ''}
                                                            placeholder="widgets.filterWidget.tickLabelsPlaceholder"
                                                            onChange={(value) => onChange('layout.tickLabels', value)}
                                                        />
                                                        {showTickLabelsAutofillButton && (
                                                            <InputGroup.Button>
                                                                <OverlayTrigger
                                                                    placement="top"
                                                                    overlay={(
                                                                        <Tooltip id="ms-filter-slider-fill-tick-labels-tooltip">
                                                                            <Message msgId="widgets.filterWidget.fillTickLabelsTooltip" />
                                                                        </Tooltip>
                                                                    )}
                                                                >
                                                                    <Button
                                                                        className="ms-filter-slider-fill-tick-labels-btn"
                                                                        bsSize="small"
                                                                        onClick={handleAutofillTickLabels}
                                                                    >
                                                                        <Glyphicon glyph="list" />
                                                                    </Button>
                                                                </OverlayTrigger>
                                                            </InputGroup.Button>
                                                        )}
                                                    </InputGroup>
                                                </FormGroup>
                                            </>)}
                                        </>
                                    )}
                                </>
                            )}
                            <FormGroup className="form-group-flex">
                                <ControlLabel>
                                    <Message msgId="widgets.filterWidget.defaultExpanded" />&nbsp;
                                    <InfoPopover
                                        placement="top"
                                        text={<Message msgId="widgets.filterWidget.defaultExpandedTooltip" />}
                                        iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                    />
                                </ControlLabel>
                                <Checkbox
                                    checked={layout.defaultExpanded !== false}
                                    onChange={() => onChange('layout.defaultExpanded', !(layout.defaultExpanded !== false))}
                                />
                            </FormGroup>
                            <FormGroup className="form-group-flex">
                                <ControlLabel>
                                    <Message msgId="widgets.filterWidget.showConnectedLayers" />&nbsp;
                                    <InfoPopover
                                        placement="top"
                                        text={<Message msgId="widgets.filterWidget.showConnectedLayersTooltip" />}
                                        iconStyle={{ marginLeft: 8, color: '#999', cursor: 'default' }}
                                    />
                                </ControlLabel>
                                <Checkbox
                                    checked={layout.showConnectedLayers !== false}
                                    onChange={() => onChange('layout.showConnectedLayers', !(layout.showConnectedLayers !== false))}
                                />
                            </FormGroup>
                        </div>
                    </Collapse>
                )}
            </Panel>
        </div>
    );
};

export default FilterLayoutTab;
