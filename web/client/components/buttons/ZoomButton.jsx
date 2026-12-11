
/**
 * Copyright 2016, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import PropTypes from 'prop-types';
import React from 'react';

import Button from '../misc/Button';
import { Glyphicon, Tooltip } from 'react-bootstrap';
import OverlayTrigger from '../misc/OverlayTrigger';
import { getMessageById } from '../../utils/LocaleUtils';

class ZoomButton extends React.Component {
    static contextTypes = {
        messages: PropTypes.object
    };

    static propTypes = {
        'aria-label': PropTypes.string,
        id: PropTypes.string,
        style: PropTypes.object,
        glyphicon: PropTypes.string,
        text: PropTypes.string,
        btnSize: PropTypes.oneOf(['large', 'small', 'xsmall']),
        className: PropTypes.string,
        help: PropTypes.oneOfType([PropTypes.string, PropTypes.element]),
        step: PropTypes.number,
        currentZoom: PropTypes.number,
        minZoom: PropTypes.number,
        maxZoom: PropTypes.number,
        onZoom: PropTypes.func,
        tooltip: PropTypes.element,
        tooltipPlace: PropTypes.string,
        bsStyle: PropTypes.string
    };

    static defaultProps = {
        id: "mapstore-zoom",
        className: "square-button",
        glyphicon: "plus",
        btnSize: 'xsmall',
        tooltipPlace: "left",
        step: 1,
        currentZoom: 3,
        minZoom: 0,
        maxZoom: 28,
        onZoom: () => {},
        bsStyle: "default",
        style: {}
    };

    render() {
        return this.addTooltip(
            <Button
                id={this.props.id}
                aria-label={this.props['aria-label'] || getMessageById(this.context.messages, this.props.step > 0 ? 'zoombuttons.zoomInTooltip' : 'zoombuttons.zoomOutTooltip')}
                style={this.props.style}
                onClick={() => this.props.onZoom(this.props.currentZoom + this.props.step)}
                className={this.props.className}
                disabled={this.props.currentZoom + this.props.step > this.props.maxZoom || this.props.currentZoom + this.props.step < this.props.minZoom}
                bsStyle={this.props.bsStyle}
            >
                {this.props.glyphicon ? <Glyphicon glyph={this.props.glyphicon}/> : null}
                {this.props.glyphicon && this.props.text ? "\u00A0" : null}
                {this.props.text}
                {this.props.help}
            </Button>
        );
    }

    addTooltip = (btn) => {
        if (!this.props.tooltip) {
            return btn;
        }
        let tooltip = <Tooltip id={`${this.props.id}-tooltip`}>{this.props.tooltip}</Tooltip>;
        return (
            <OverlayTrigger placement={this.props.tooltipPlace} key={"overlay-trigger." + this.props.id} overlay={tooltip}>
                {btn}
            </OverlayTrigger>
        );
    };
}

export default ZoomButton;
