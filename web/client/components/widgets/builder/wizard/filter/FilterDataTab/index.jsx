/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React, { useCallback, useEffect } from 'react';
import PropTypes from 'prop-types';
import UserDefinedValuesDataGrid from '../UserDefinedValuesDataGrid';
import { useFilterData } from './hooks/useFilterData';
import { useLayerAttributes } from './hooks/useLayerAttributes';
import { useAttributeSync } from './hooks/useAttributeSync';
import DataSourceSelector from './components/DataSourceSelector';
import UserDefinedTypeSelector from './components/UserDefinedTypeSelector';
import LayerSelectorField from './components/LayerSelectorField';
import ValuesFromSelector from './components/ValuesFromSelector';
import FilterAttributesSection from './components/FilterAttributesSection';
import MaxFeaturesInput from './components/MaxFeaturesInput';
import FilterCompositionSelector from './components/FilterCompositionSelector';
import FilterSelectionModeSelector from './components/FilterSelectionModeSelector';
import RangeDomainSelector from './components/RangeDomainSelector';
import { VALUES_FROM_TYPES, USER_DEFINED_TYPES, DATA_SOURCE_TYPES, FILTER_SELECTION_MODES } from './constants';
import { isFilterValid } from '../../../../../../utils/FilterUtils';
import { RANGE_VARIANTS, RANGE_SELECTION_MODE, isRangeAttributeType } from '../../../../../../utils/FilterRangeUtils';

const getMissingAttributeTypeUpdates = ({
    attributeOptions = [],
    valueAttribute,
    valueAttributeType,
    labelAttribute,
    labelAttributeType
}) => {
    const updates = [];

    if (valueAttribute && !valueAttributeType) {
        const valueAttributeOption = attributeOptions.find(option =>
            option?.value === valueAttribute
        );
        if (valueAttributeOption?.type) {
            updates.push(['data.valueAttributeType', valueAttributeOption.type]);
        }
    }

    if (labelAttribute && !labelAttributeType) {
        const labelAttributeOption = attributeOptions.find(option =>
            option?.value === labelAttribute
        );
        if (labelAttributeOption?.type) {
            updates.push(['data.labelAttributeType', labelAttributeOption.type]);
        }
    }

    return updates;
};

const FilterDataTab = ({
    data = {},
    onChange: onChangeProp = () => {},
    onOpenLayerSelector = () => {},
    openFilterEditor,
    onEditorChange = () => {},
    dashBoardEditing,
    selections = {},
    interactions = [],
    globalWidgetMode = false,
    locale
}) => {
    // Normalize and derive filter data
    const filterDataState = useFilterData(data);

    // Fetch attributes from WFS
    const {
        attributeOptions,
        isLoading: attributesLoading,
        error: attributesError
    } = useLayerAttributes(
        filterDataState.selectedLayerObject,
        filterDataState.hasLayerSelection
    );

    // Enhanced onChange handler with auto-sync
    const onChange = useAttributeSync(data, onChangeProp, onEditorChange, selections, interactions);

    // Backward compatibility: Back fill missing attribute types for older saved filters
    useEffect(() => {
        if (!attributeOptions?.length) {
            return;
        }

        getMissingAttributeTypeUpdates({
            attributeOptions,
            valueAttribute: filterDataState.valueAttribute,
            valueAttributeType: filterDataState.valueAttributeType,
            labelAttribute: filterDataState.labelAttribute,
            labelAttributeType: filterDataState.labelAttributeType
        }).forEach(([key, value]) => {
            onChangeProp(key, value);
        });
    }, [
        attributeOptions,
        filterDataState.valueAttribute,
        filterDataState.valueAttributeType,
        filterDataState.labelAttribute,
        filterDataState.labelAttributeType,
        onChangeProp
    ]);

    // Generic handler factory for simple onChange handlers
    const createChangeHandler = (key) => (value) => {
        onChange(key, value);
    };

    // Handlers
    const isRange = filterDataState.isUserDefined && filterDataState.userDefinedType === USER_DEFINED_TYPES.CONTINUOUS_INTERVAL;
    const rangeAttributeOptions = (attributeOptions || []).filter(option => isRangeAttributeType(option?.type));

    // Layout and data an interval needs, and the ones a list gets back when the interval is left.
    const setIntervalDefaults = (toInterval, listSelectionMode = 'multiple') => {
        if (toInterval) {
            if (!isRangeAttributeType(filterDataState.valueAttributeType)) {
                onChange('data.valueAttribute', undefined);
                onChange('data.valueAttributeType', undefined);
            }
            onChange('layout.variant', RANGE_VARIANTS.FIELDS);
            onChange('layout.selectionMode', RANGE_SELECTION_MODE);
            // An interval without limits is no filter, so the modes for an empty selection do not apply.
            onChange('data.noSelectionMode', FILTER_SELECTION_MODES.NO_FILTER);
        } else {
            onChange('layout.variant', 'checkbox');
            onChange('layout.selectionMode', listSelectionMode);
        }
    };
    const handleValuesFromChange = (nextValue) => {
        if (nextValue === filterDataState.valuesFrom) {
            return;
        }
        onChange('data.valuesFrom', nextValue);
        // Clear labelAttribute when switching to grouped mode
        if (nextValue === VALUES_FROM_TYPES.GROUPED) {
            onChange('data.labelAttribute', undefined);
        }
    };

    const handleUserDefinedItemsChange = (items) => {
        onChange('data.userDefinedItems', items);
    };

    const handleEditUserDefinedItemFilter = useCallback((itemId) => {
        onEditorChange('editingDefaultFilter', false);
        onEditorChange('editingUserDefinedItemId', itemId);
        setTimeout(() => {
            openFilterEditor();
        }, 0);
    }, [onEditorChange, openFilterEditor]);

    const handleEditUserDefinedItemStyle = useCallback((itemId) => {
        // Store which user-defined item is being edited (for any additional handling if needed)
        onEditorChange('editingUserDefinedItemId', itemId);
    }, [onEditorChange]);

    // Generic handlers using the factory function
    const handleValueAttributeChange = useCallback((option) => {
        onChange('data.valueAttribute', option?.value);
        onChange('data.valueAttributeType', option?.type);
        if (!filterDataState.labelAttribute) {
            onChange('data.labelAttributeType', option?.type);
        }
    }, [onChange, filterDataState.labelAttribute]);
    const handleLabelAttributeChange = useCallback((option) => {
        onChange('data.labelAttribute', option?.value);
        onChange('data.labelAttributeType', option?.type);
    }, [onChange]);
    const handleSortByAttributeChange = createChangeHandler('data.sortByAttribute');
    const handleSortOrderChange = createChangeHandler('data.sortOrder');
    const handleMaxFeaturesChange = createChangeHandler('data.maxFeatures');
    const handleFilterCompositionChange = createChangeHandler('data.filterComposition');
    const handleNoSelectionModeChange = createChangeHandler('data.noSelectionMode');
    const handleAttributeFormatChange = (name, format) => onChange('data.attributeFormats', { ...filterDataState.filterData?.attributeFormats, [name]: format });
    const handleDataSourceChange = (nextSource) => {
        onChange('data.dataSource', nextSource);
        // Clear items when dataSource changes
        onChange('items', []);
        const toInterval = nextSource === DATA_SOURCE_TYPES.USER_DEFINED && filterDataState.userDefinedType === USER_DEFINED_TYPES.CONTINUOUS_INTERVAL;
        if (toInterval !== isRange) {
            setIntervalDefaults(toInterval);
        }
    };
    const handleUserDefinedTypeChange = (value) => {
        onChange('data.userDefinedType', value);
        // Clear userDefinedItems when type changes
        onChange('data.userDefinedItems', []);
        // Force selectionMode to single when Style List is selected
        if (value === USER_DEFINED_TYPES.STYLE_LIST) {
            onChange('layout.selectionMode', 'single');
        }
        const toInterval = value === USER_DEFINED_TYPES.CONTINUOUS_INTERVAL;
        if (toInterval !== isRange) {
            setIntervalDefaults(toInterval, value === USER_DEFINED_TYPES.STYLE_LIST ? 'single' : 'multiple');
        }
    };

    const handleEditDefaultFilter = useCallback(() => {
        onEditorChange('editingUserDefinedItemId', null);
        onEditorChange('editingDefaultFilter', true);
        setTimeout(() => {
            openFilterEditor();
        }, 0);
    }, [onEditorChange, openFilterEditor]);

    return (
        <div className="ms-filter-wizard-data-tab">
            <DataSourceSelector
                value={filterDataState.dataSource}
                onChange={handleDataSourceChange}
            />

            {filterDataState.isUserDefined && (
                <UserDefinedTypeSelector
                    value={filterDataState.userDefinedType}
                    onChange={handleUserDefinedTypeChange}
                    selectedLayer={filterDataState.selectedLayerObject}
                />
            )}

            <LayerSelectorField
                onFilterLayer={() => {
                    openFilterEditor();
                }}
                layer={filterDataState.selectedLayerObject}
                layerIsRequired={filterDataState.layerIsRequired}
                onOpenLayerSelector={onOpenLayerSelector}
                dashBoardEditing={dashBoardEditing}
                globalWidgetMode={globalWidgetMode}
                // the items of a user defined list have their own filters; an interval reads its limits from the layer
                hideFilter={filterDataState.isUserDefined && !isRange}
            />

            {filterDataState.isFeaturesSource && (
                <>
                    <ValuesFromSelector
                        value={filterDataState.valuesFrom}
                        onChange={handleValuesFromChange}
                    />

                    <FilterAttributesSection
                        valuesFrom={filterDataState.valuesFrom}
                        valueAttribute={filterDataState.valueAttribute}
                        labelAttribute={filterDataState.labelAttribute}
                        sortByAttribute={filterDataState.sortByAttribute}
                        sortOrder={filterDataState.sortOrder}
                        attributeOptions={attributeOptions}
                        isLoading={attributesLoading}
                        hasLayerSelection={filterDataState.hasLayerSelection}
                        error={attributesError}
                        onValueAttributeChange={handleValueAttributeChange}
                        onLabelAttributeChange={handleLabelAttributeChange}
                        onSortByAttributeChange={handleSortByAttributeChange}
                        onSortOrderChange={handleSortOrderChange}
                        attributeFormats={filterDataState.filterData?.attributeFormats}
                        onAttributeFormatChange={handleAttributeFormatChange}
                        locale={locale}
                    />

                    <MaxFeaturesInput
                        value={filterDataState.maxFeaturesValue}
                        onChange={handleMaxFeaturesChange}
                    />
                </>
            )}

            {isRange && (
                <>
                    <FilterAttributesSection
                        valueOnly
                        valueAttribute={filterDataState.valueAttribute}
                        attributeOptions={rangeAttributeOptions}
                        isLoading={attributesLoading}
                        hasLayerSelection={filterDataState.hasLayerSelection}
                        error={attributesError}
                        onValueAttributeChange={handleValueAttributeChange}
                        onLabelAttributeChange={handleLabelAttributeChange}
                        onSortByAttributeChange={handleSortByAttributeChange}
                        onSortOrderChange={handleSortOrderChange}
                        attributeFormats={filterDataState.filterData?.attributeFormats}
                        onAttributeFormatChange={handleAttributeFormatChange}
                        locale={locale}
                    />
                    <RangeDomainSelector
                        value={filterDataState.filterData?.range}
                        attributeType={filterDataState.valueAttributeType}
                        onChange={createChangeHandler('data.range')}
                        locale={locale}
                    />
                </>
            )}

            {filterDataState.isUserDefined && !isRange && (
                <UserDefinedValuesDataGrid
                    items={filterDataState.userDefinedItems}
                    onChange={handleUserDefinedItemsChange}
                    onEditFilter={handleEditUserDefinedItemFilter}
                    onEditStyle={handleEditUserDefinedItemStyle}
                    userDefinedType={filterDataState.userDefinedType}
                    layer={filterDataState.selectedLayerObject}
                />
            )}

            {filterDataState.userDefinedType !== USER_DEFINED_TYPES.STYLE_LIST && (
                <>
                    {!isRange && <FilterCompositionSelector
                        value={filterDataState.filterComposition}
                        onChange={handleFilterCompositionChange}
                    />}

                    {!isRange && <FilterSelectionModeSelector
                        value={filterDataState.noSelectionMode}
                        onChange={handleNoSelectionModeChange}
                        defaultFilter={filterDataState?.defaultFilter}
                        onDefineFilter={handleEditDefaultFilter}
                        isFilterValid={isFilterValid}
                    />}
                </>
            )}
        </div>
    );
};

FilterDataTab.propTypes = {
    data: PropTypes.object,
    onChange: PropTypes.func,
    onOpenLayerSelector: PropTypes.func,
    openFilterEditor: PropTypes.func,
    onEditorChange: PropTypes.func,
    dashBoardEditing: PropTypes.bool,
    interactions: PropTypes.array,
    globalWidgetMode: PropTypes.bool,
    locale: PropTypes.string
};

export default FilterDataTab;
