/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { connect } from 'react-redux';
import { createStructuredSelector } from 'reselect';
import isEmpty from 'lodash/isEmpty';
import { Glyphicon } from 'react-bootstrap';

import { createPlugin } from '../../utils/PluginsUtils';
import resourcesReducer from './reducers/resources';
import {
    resetSelectedResource,
    searchResources,
    setDetailPanelTab,
    setSelectedResource,
    setShowDetails,
    updateSelectedResource
} from './actions/resources';
import {
    getSelectedResource,
    getMonitoredStateSelector,
    getRouterLocation,
    getShowDetails,
    getDetailPanelTab,
    getAvailableResourceTypes
} from './selectors/resources';
import { getPendingChanges, getResourceInfoByType } from './selectors/save';
import { setPendingChanges as setPendingChangesAction } from './actions/save';
import ResourcePermissions from './containers/ResourcePermissions';
import ResourceAbout from './containers/ResourceAbout';
import { updateResource } from '../../observables/geostore';
import { userSelector } from '../../selectors/security';
import ResourcesPanelWrapper from './components/ResourcesPanelWrapper';
import TargetSelectorPortal from './components/TargetSelectorPortal';
import useResourcePanelWrapper from './hooks/useResourcePanelWrapper';
import { withResizeDetector } from 'react-resize-detector';
import { requestResource, facets } from '../../api/ResourcesCatalog';
import PendingStatePrompt from './containers/PendingStatePrompt';
import ResourceDetailsComponent from './containers/ResourceDetails';
import Button from '../../components/layout/Button';
import { parseResourceProperties } from '../../utils/GeostoreUtils';
import { getResourceInfo } from '../../utils/ResourcesUtils';
import Text from '../../components/layout/Text';
import FlexBox from '../../components/layout/FlexBox';
import tooltip from '../../components/misc/enhancers/tooltip';
import useComputedPendingChanges from './hooks/useComputedPendingChanges';
import { DEFAULT_TABS, mergeConfig } from './utils/ResourceDetailsUtils';

const ButtonWithTooltip = tooltip(Button);

const tabComponents = {
    permissions: ResourcePermissions,
    about: ResourceAbout
};

/**
 * This plugin shows details of a resource
 * @memberof plugins
 * @class
 * @name ResourceDetails
 * @prop {object[]} cfg.tabs configuration for the available tabs
 * @prop {object[]} cfg.tabsOverride optional partial tab override objects merged by id onto tabs
 * @prop {string} cfg.resourceType one of `MAP`, `DASHBOARD` or `GEOSTORY` when used in a viewer, if undefined can be used in the homepage
 * @prop {string} cfg.headerNodeSelector optional valid query selector for the header in the page, used to set the position of the panel
 * @prop {string} cfg.navbarNodeSelector optional valid query selector for the navbar under the header, used to set the position of the panel
 * @prop {string} cfg.footerNodeSelector optional valid query selector for the footer in the page, used to set the position of the panel
 * @prop {string} cfg.targetSelector optional valid query selector for a node used to mount the plugin root component
 * @example
 * {
 *  "name": "ResourceDetails",
 *  "cfg": {
 *      "resourceType": "MAP",
 *      "tabs": [
 *          {
 *              "type": "text",
 *              "labelId": "myMassageIdForName",
 *              "editable": true,
 *              "path": "name"
 *          },
 *          {
 *              "type": "text",
 *              "labelId": "myMassageIdForMyAttribute",
 *              "disableIf": "{!state('userrole')}",
 *              "path": "attributes.myAttribute"
 *          },
 *          {
 *              "type": "date",
 *              "labelId": "myMassageIdForCreation",
 *              "path": "creation",
 *              "format": "MMMM Do YYYY"
 *          },
 *          {
 *              "type": "tag",
 *              "labelId": "myMassageIdForTags",
 *              "path": "tags",
 *              "editable": true,
 *              "facet": "tag",
 *              "itemColor": "color",
 *              "disableIf": "{!state('userrole')}",
 *              "filter": "filter{tag.in}"
 *          },
 *          {
 *              "type": "boolean",
 *              "labelId": "myMassageIdForAdvertised",
 *              "path": "advertised",
 *              "disableIf": "{!state('resourceCanEdit')}",
 *              "editable": true
 *          },
 *          {
 *              "type": "tab",
 *              "items": [
 *                  {
 *                      "id": "title",
 *                      "type": "text",
 *                      "labelId": "title",
 *                      "value": "Default Title"
 *                  },
 *                  {
 *                      "id": "owner",
 *                      "type": "link",
 *                      "labelId": "owner",
 *                      "value": "admin",
 *                      "lastItem": true
 *                  },
 *                  {
 *                      "type": "date",
 *                      "format": "YYYY-MM-DD HH:mm",
 *                      "labelId": "created",
 *                      "value": "{get(state('gnResourceData'), 'created')}"
 *                  }
 *              ]
 *          }
 *      ]
 *  }
 * }
 */
function ResourceDetails({
    targetSelector,
    headerNodeSelector = '#ms-brand-navbar',
    navbarNodeSelector = '',
    footerNodeSelector = '#ms-footer',
    width,
    height,
    show,
    onShow,
    enableFilters,
    resourceInfo,
    setPendingChanges,
    tabs: propsTabs = DEFAULT_TABS,
    tabsOverride,
    ...props
}) {

    const tabs = useMemo(
        () => mergeConfig(propsTabs, tabsOverride),
        [propsTabs, tabsOverride]
    );

    const {
        stickyTop,
        stickyBottom
    } = useResourcePanelWrapper({
        headerNodeSelector,
        navbarNodeSelector,
        footerNodeSelector,
        width,
        height,
        active: true
    });

    const [editing, setEditing] = useState();
    const [error, setError] = useState(false);
    const [confirmModal, setConfirmModal] = useState(false);

    // TODO: we should remove this duplication
    // either the Save become used inside the homepage as child plugin in ResourceDetails
    // or the PendingChanges becomes a separate plugin from both Save and ResourceDetails
    useComputedPendingChanges({
        initialResource: resourceInfo?.initialResource,
        resource: resourceInfo?.resource,
        data: resourceInfo?.data,
        setPendingChanges: setPendingChanges,
        // exclude computation in case user is anonymous
        // or inside a viewer because there is already Save plugin managing this (resourceType is undefined)
        // or if resource editor is not opened
        disabled: !props.user || props.resourceType !== undefined || !show
    });

    useEffect(() => {
        return () => {
            props.onSelect(null, props.resourcesGridId);
            onShow(false);
        };
    }, []);

    const shouldUseConfirmModal = (force) => !force && props.resourceType === undefined && !isEmpty(props.pendingChanges);

    function handleToggleEditing(force) {
        if (editing && shouldUseConfirmModal(force)) {
            setConfirmModal('editing');
            return;
        }
        setEditing(!editing);
        setError(false);
        return;
    }

    function handleClose(force) {
        if (shouldUseConfirmModal(force)) {
            setConfirmModal('close');
            return;
        }
        if (props.resourceType === undefined) {
            props.onSelect(null, props.resourcesGridId);
        }
        onShow(false);
        setEditing(false);
        setError(false);
        return;
    }

    function handleConfirm() {
        const isClose = confirmModal === 'close';
        setConfirmModal(false);
        props.onReset();
        if (isClose) {
            handleClose(true);
            return;
        }
        handleToggleEditing(true);
    }

    return (
        <TargetSelectorPortal targetSelector={targetSelector}>
            <ResourcesPanelWrapper
                className="ms-resource-detail shadow-md"
                top={stickyTop}
                bottom={stickyBottom}
                show={show}
                editing={editing}
                enabled={show}
            >
                <ResourceDetailsComponent
                    {...props}
                    editing={editing}
                    setEditing={setEditing}
                    onToggleEditing={handleToggleEditing}
                    error={error}
                    setError={setError}
                    onClose={handleClose}
                    tabComponents={tabComponents}
                    setRequest={requestResource}
                    updateRequest={updateResource}
                    facets={facets}
                    tabs={tabs}
                    enableFilters={enableFilters}
                    resourceInfo={resourceInfo}
                />
            </ResourcesPanelWrapper>
            {props.resourceType === undefined ? <PendingStatePrompt
                show={!!confirmModal}
                onCancel={() => setConfirmModal(false)}
                onConfirm={handleConfirm}
                pendingState={!isEmpty(props.pendingChanges)}
                titleId="resourcesCatalog.detailsPendingChangesTitle"
                descriptionId="resourcesCatalog.detailsPendingChangesDescription"
                cancelId="resourcesCatalog.detailsPendingChangesCancel"
                confirmId="resourcesCatalog.detailsPendingChangesConfirm"
                variant="danger"
            /> : null}
        </TargetSelectorPortal>
    );
}

const resourceDetailsConnect = connect(
    createStructuredSelector({
        resource: getSelectedResource,
        pendingChanges: getPendingChanges,
        resourceInfo: getResourceInfoByType,
        user: userSelector,
        monitoredState: getMonitoredStateSelector,
        location: getRouterLocation,
        show: getShowDetails,
        selectedTab: getDetailPanelTab,
        availableResourceTypes: getAvailableResourceTypes
    }),
    {
        onSelect: setSelectedResource,
        onChange: updateSelectedResource,
        onSearch: searchResources,
        onReset: resetSelectedResource,
        onShow: setShowDetails,
        onSelectTab: setDetailPanelTab,
        setPendingChanges: setPendingChangesAction
    }
);

function DetailsButton({
    resource: selectedResource,
    resourceInfo,
    resourceType,
    onSelect,
    onShow,
    show,
    component,
    menuItem,
    isSidebar
}) {

    if (!resourceType) {
        return null;
    }
    const resource = selectedResource ? undefined : parseResourceProperties({
        ...resourceInfo?.initialResource,
        category: {
            name: resourceType
        }
    });
    const handleClick = () => {
        if (resource) {
            onSelect(resource);
        }
        onShow(true);
    };
    if (isSidebar) {
        const Component = component;
        return (
            <Component
                active={show}
                onClick={handleClick}
                glyph="details"
                labelId="resourcesCatalog.viewResourceProperties"
                menuItem={menuItem}
            />
        );
    }
    const { title } = getResourceInfo(resource || selectedResource);
    return (
        <FlexBox component="li" centerChildrenVertically>
            <ButtonWithTooltip
                active={show}
                square
                tooltipId="resourcesCatalog.viewResourceProperties"
                tooltipPosition="bottom"
                onClick={handleClick}
                borderTransparent
            >
                <Glyphicon glyph="details" />
            </ButtonWithTooltip>
            <Text ellipsis>
                {title}
            </Text>
        </FlexBox>
    );
}

const ConnectedDetailsButton = resourceDetailsConnect(DetailsButton);

export default createPlugin('ResourceDetails', {
    component: resourceDetailsConnect(withResizeDetector(ResourceDetails)),
    containers: {
        BrandNavbar: {
            priority: 2,
            target: 'left-menu',
            Component: ConnectedDetailsButton,
            doNotHide: true,
            position: 5
        },
        SidebarMenu: {
            priority: 1,
            position: 32,
            tool: (props) => <ConnectedDetailsButton {...props} isSidebar />,
            doNotHide: true
        },
        ResourcesGrid: {
            priority: 3,
            target: 'card-buttons',
            position: 2,
            Component: connect(
                createStructuredSelector({
                    selectedResource: getSelectedResource
                }),
                {
                    onSelect: setSelectedResource,
                    onShow: setShowDetails
                }
            )(({ resourcesGridId, resource, onSelect, component, selectedResource, onShow }) => {
                const Component = component;
                function handleClick() {
                    if (selectedResource?.id !== resource?.id) {
                        onSelect(resource, resourcesGridId);
                        onShow(true, resourcesGridId);
                    }
                }
                return (
                    <Component
                        onClick={handleClick}
                        glyph="details"
                        square
                        labelId="resourcesCatalog.viewResourceProperties"
                    />
                );
            }),
            doNotHide: true
        }
    },
    epics: {},
    reducers: {
        resources: resourcesReducer
    }
});
