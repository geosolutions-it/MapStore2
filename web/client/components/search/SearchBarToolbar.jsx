/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
*/

import React, { useRef } from 'react';
import PropTypes from 'prop-types';
import Spinner from 'react-spinkit';
import { uniqueId } from 'lodash';

import Toolbar from '../misc/toolbar/Toolbar';
import { getMessageById } from '../../utils/LocaleUtils';

const getSpinnerStyle = (splitTools) => {
    const nonSplittedStyle = {
        right: "69px",
        zIndex: 1,
        top: "13px"
    };
    const splittedStyle = {
        right: "69px",
        zIndex: 1,
        top: "13px"
    };
    return Object.assign({}, {position: "absolute"}, splitTools ? {...splittedStyle} : {...nonSplittedStyle});
};

const SearchBarToolbar = ({
    loading,
    splitTools,
    toolbarProps = {},
    toolbarButtons = [],
    children
}, context) => {
    const toolbarId = useRef();
    if (!toolbarId.current) {
        toolbarId.current = uniqueId('search-toolbar-');
    }
    const buttons = toolbarButtons.map((button, index) => {
        const label = button['aria-label'] || button.tooltipId;
        return {
            keyProp: `${toolbarId.current}-${index}`,
            ...button,
            ...(label && {'aria-label': getMessageById(context.messages, label)})
        };
    });
    return (<span className="search-toolbar-options">
        {loading && <Spinner style={getSpinnerStyle(splitTools)} spinnerName="pulse" noFadeIn/>}
        <Toolbar
            btnGroupProps = {{ className: 'btn-group-menu-options'}}
            btnDefaultProps = {{ className: 'square-button', bsStyle: 'primary' }}
            {...toolbarProps}
            buttons={buttons}/>
        {children}
    </span>);
};

SearchBarToolbar.contextTypes = {messages: PropTypes.object};

export default SearchBarToolbar;
